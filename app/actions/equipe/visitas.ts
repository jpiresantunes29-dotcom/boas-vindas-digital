"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import type { Estado } from "@/app/actions/equipe/estado";
import { avisarEscalados, avisarResponsaveis, TEXTOS_RESPONSAVEIS, textoRespostaDoPedido } from "@/lib/equipe/avisos";
import { banco, dados, idValido, registrar } from "@/lib/equipe/banco";
import { ehMenor, hojeNaIgreja } from "@/lib/equipe/datas";
import { obterPessoa } from "@/lib/equipe/pessoas";
import { exigirResponsavel, exigirUsuario } from "@/lib/equipe/sessao";
import { listarCasais } from "@/lib/equipe/casais";
import {
  convidarCasais,
  criarPedido,
  desistir,
  entregarAoCasal,
  marcarDia,
  pedidoEmAndamento,
  voltarParaCombinar,
} from "@/lib/equipe/pedidos";
import { SITUACOES_ABERTAS } from "@/lib/equipe/tipos";
import { errosPorCampo, lerFormulario, mudancaSchema, pedidoSchema } from "@/lib/equipe/validacao";
import { listarEquipe, obterVisita } from "@/lib/equipe/visitas";
import { enviarOuGuardar } from "@/lib/notificacao/filaWhatsApp";

const NAO_ENCONTRADA = "Esta visita não foi encontrada. Volte para a agenda.";

const agora = () => new Date().toISOString();

function atualizarTelas() {
  revalidatePath("/equipe", "layout");
}

// ---------------------------------------------------------------------------
// Novo pedido de visita (sem dia e sem quem vai) e mudanças do responsável
// ---------------------------------------------------------------------------

export async function novoPedido(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const lido = pedidoSchema.safeParse(lerFormulario(formulario, ["pessoaId", "endereco", "observacao"]));
  if (!lido.success) {
    const campos = errosPorCampo(lido.error);
    return { erro: Object.values(campos)[0], campos };
  }
  const pessoa = await obterPessoa(lido.data.pessoaId);
  if (!pessoa) return { erro: "Escolha quem será visitado." };
  if (!pessoa.pediu_visita_em && formulario.get("aceitouVisita") !== "sim") {
    return { erro: "Confirme que a pessoa aceitou receber a visita." };
  }
  if (ehMenor(pessoa.data_nascimento, hojeNaIgreja()) && formulario.get("comResponsavel") !== "sim") {
    return { erro: "Menor de 18 anos só é visitado com o responsável presente. Confirme isso." };
  }
  const existente = await pedidoEmAndamento(pessoa.id);
  if (existente) redirect(`/equipe/visitas/${existente}?aviso=ja_existe`);

  const id = await criarPedido({
    pessoaId: pessoa.id,
    endereco: lido.data.endereco,
    observacao: lido.data.observacao,
    criadoPor: usuario.id,
    origem: "equipe",
  });
  await registrar(usuario.id, "pedido de visita criado", id);
  after(async () => {
    const visita = await obterVisita(id);
    if (visita) await convidarCasais(visita);
  });

  atualizarTelas();
  redirect(`/equipe/visitas/${id}?aviso=pedido`);
}

export async function mudarVisita(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const campos = lerFormulario(formulario, ["visitaId", "data", "hora", "endereco", "observacao", "casalId"]);
  const anterior = await obterVisita(campos.visitaId);
  if (!anterior || ["realizada", "cancelada"].includes(anterior.situacao)) return { erro: NAO_ENCONTRADA };

  const lido = mudancaSchema.safeParse(campos);
  if (!lido.success) {
    const erros = errosPorCampo(lido.error);
    return { erro: Object.values(erros)[0], campos: erros };
  }
  const { data, hora, endereco, observacao, casalId } = lido.data;
  if (data && data < hojeNaIgreja()) return { erro: "Este dia já passou. Escolha outro." };

  const casais = await listarCasais();
  const casal = casalId ? casais.find((c) => c.id === casalId && c.ativo) : null;
  if (casalId && !casal) return { erro: "Escolha um casal ativo." };
  if (data && !casal && !anterior.casal) return { erro: "Para marcar o dia, escolha antes o casal que vai." };

  const mudouLugar = anterior.endereco !== endereco;
  const mudouDia = (anterior.data ?? "") !== (data ?? "") || (anterior.hora?.slice(0, 5) ?? "") !== (hora ?? "");
  dados(
    await banco()
      .from("visitas")
      .update({ endereco, observacao, updated_at: agora() })
      .eq("id", anterior.id)
  );

  if (!casal && anterior.casal_id) {
    // Tirou o casal: o pedido volta para todos os casais.
    await desistir(anterior.id);
    await registrar(usuario.id, "casal retirado da visita", anterior.id);
    atualizarTelas();
    redirect(`/equipe/visitas/${anterior.id}?aviso=alterada`);
  }

  const trocouCasal = Boolean(casal && casal.id !== anterior.casal_id);
  if (casal && trocouCasal) await entregarAoCasal(anterior.id, casal, { peloResponsavel: true });

  if (data && hora && mudouDia) {
    await marcarDia(anterior.id, data, hora);
  } else if (!data && anterior.data) {
    await voltarParaCombinar(anterior.id);
  } else if (mudouLugar && anterior.data && !trocouCasal) {
    const salva = (await obterVisita(anterior.id))!;
    after(() => avisarEscalados("mudou", salva));
  }

  await registrar(usuario.id, "visita alterada", anterior.id);
  atualizarTelas();
  redirect(`/equipe/visitas/${anterior.id}?aviso=alterada`);
}

export async function cancelarVisita(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const visita = await obterVisita(String(formulario.get("visitaId") ?? ""));
  if (!visita || ["realizada", "cancelada"].includes(visita.situacao)) return { erro: NAO_ENCONTRADA };

  dados(
    await banco()
      .from("visitas")
      .update({ situacao: "cancelada", updated_at: agora() })
      .eq("id", visita.id)
  );
  if (formulario.get("manterPedido") !== "sim") {
    dados(
      await banco().from("pessoas").update({ pediu_visita_em: null }).eq("id", visita.pessoa_id)
    );
  }
  await registrar(usuario.id, "visita cancelada", visita.id);
  after(() => avisarEscalados("cancelada", visita));

  atualizarTelas();
  redirect(`/equipe/visitas/${visita.id}?aviso=cancelada`);
}

export async function confirmarHorario(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const visita = await obterVisita(String(formulario.get("visitaId") ?? ""));
  if (!visita || visita.situacao !== "marcada") return { erro: NAO_ENCONTRADA };

  dados(
    await banco()
      .from("visitas")
      .update({ situacao: "confirmada", updated_at: agora() })
      .eq("id", visita.id)
  );
  await registrar(usuario.id, "horário confirmado com a pessoa", visita.id);
  atualizarTelas();
  return { ok: "Anotado: a pessoa confirmou o horário." };
}

export async function dispensarPedido(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const pessoa = await obterPessoa(String(formulario.get("pessoaId") ?? ""));
  if (!pessoa) return { erro: "Ficha não encontrada." };

  dados(await banco().from("pessoas").update({ pediu_visita_em: null }).eq("id", pessoa.id));
  await registrar(usuario.id, "pedido de visita retirado da lista", pessoa.id);
  atualizarTelas();
  return { ok: "Pedido retirado da lista." };
}

// ---------------------------------------------------------------------------
// O que quem vai visitar pode fazer
// ---------------------------------------------------------------------------

export async function registrarRelato(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirUsuario();
  const { visitaId, resultado, texto, proximoPasso } = lerFormulario(formulario, [
    "visitaId",
    "resultado",
    "texto",
    "proximoPasso",
  ]);
  if (resultado !== "realizada" && resultado !== "remarcar" && resultado !== "nao_aconteceu") {
    return { erro: "Toque em uma das opções para dizer como foi." };
  }

  const visita = await obterVisita(visitaId);
  const podeRegistrar =
    visita &&
    (usuario.papel === "responsavel" || visita.equipe.some((e) => e.equipe_id === usuario.id));
  if (!visita || !podeRegistrar || !SITUACOES_ABERTAS.includes(visita.situacao)) {
    return { erro: NAO_ENCONTRADA };
  }
  if (!visita.data || visita.data > hojeNaIgreja()) return { erro: "O dia desta visita ainda não chegou." };

  dados(
    await banco()
      .from("relatos")
      .insert({
        visita_id: visita.id,
        equipe_id: usuario.id,
        resultado,
        texto: texto.trim().slice(0, 2000) || null,
        proximo_passo: proximoPasso.trim().slice(0, 500) || null,
      })
  );
  if (resultado === "realizada") {
    dados(
      await banco().from("visitas").update({ situacao: "realizada", updated_at: agora() }).eq("id", visita.id)
    );
  } else {
    await voltarParaCombinar(visita.id);
  }
  await registrar(usuario.id, "relato registrado", visita.id);
  if (resultado !== "realizada") {
    after(() =>
      avisarResponsaveis(TEXTOS_RESPONSAVEIS.remarcar(visita), `/equipe/visitas/${visita.id}`)
    );
  }
  atualizarTelas();
  redirect(`/equipe/visitas/${visita.id}?aviso=relato`);
}

// ---------------------------------------------------------------------------
// Pedidos de mudança
// ---------------------------------------------------------------------------

export async function pedirMudanca(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirUsuario();
  const { visitaId, texto } = lerFormulario(formulario, ["visitaId", "texto"]);
  const pedido = texto.trim().slice(0, 500);
  if (pedido.length < 3) return { erro: "Escreva o que você precisa mudar." };

  const visita = await obterVisita(visitaId);
  if (!visita || ["realizada", "cancelada"].includes(visita.situacao)) return { erro: NAO_ENCONTRADA };

  dados(
    await banco()
      .from("pedidos_mudanca")
      .insert({ visita_id: visita.id, equipe_id: usuario.id, texto: pedido })
  );
  await registrar(usuario.id, "pedido de mudança", visita.id);
  after(() =>
    avisarResponsaveis(
      TEXTOS_RESPONSAVEIS.pedidoDeMudanca(usuario.nome, visita, pedido),
      `/equipe/visitas/${visita.id}`
    )
  );
  atualizarTelas();
  return { ok: "Pedido enviado. O responsável vai analisar." };
}

export async function decidirMudanca(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const id = String(formulario.get("pedidoId") ?? "");
  const decisao = formulario.get("decisao");
  if (!idValido(id) || (decisao !== "aprovado" && decisao !== "recusado")) {
    return { erro: "Escolha aprovar ou recusar." };
  }

  const decididos = dados(
    await banco()
      .from("pedidos_mudanca")
      .update({ situacao: decisao, decidido_em: agora(), decidido_por: usuario.id })
      .eq("id", id)
      .eq("situacao", "pendente")
      .select("visita_id, equipe_id")
  ) as { visita_id: string; equipe_id: string | null }[];
  if (decididos.length === 0) return { erro: "Este pedido já foi respondido." };

  const visita = await obterVisita(decididos[0].visita_id);
  const autor = (await listarEquipe()).find((m) => m.id === decididos[0].equipe_id);
  if (visita && autor) {
    after(async () => {
      await enviarOuGuardar(
        autor.celular,
        textoRespostaDoPedido(decisao, visita, autor.nome)
      );
    });
  }
  atualizarTelas();
  return {
    ok:
      decisao === "aprovado"
        ? "Aprovado. Agora toque em “Mudar visita” para fazer a alteração."
        : "Recusado. Quem pediu será avisado.",
  };
}

// ---------------------------------------------------------------------------
// O responsável escolhe (ou troca) o casal
// ---------------------------------------------------------------------------

export async function escolherCasal(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const { visitaId, casalId } = lerFormulario(formulario, ["visitaId", "casalId"]);
  const casal = (await listarCasais()).find((c) => c.id === casalId && c.ativo);
  if (!casal) return { erro: "Escolha um casal." };

  const resultado = await entregarAoCasal(visitaId, casal, { peloResponsavel: true });
  if (resultado !== "ok") return { erro: NAO_ENCONTRADA };
  await registrar(usuario.id, "casal escolhido pelo responsável", visitaId);
  atualizarTelas();
  return { ok: "Casal escolhido. Os dois estão sendo avisados pelo WhatsApp." };
}
