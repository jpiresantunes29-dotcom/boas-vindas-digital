"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import type { Estado } from "@/app/actions/equipe/estado";
import { avisarEscalados, avisarResponsaveis } from "@/lib/equipe/avisos";
import { banco, dados, idValido, registrar } from "@/lib/equipe/banco";
import { diaPorExtenso, ehMenor, hojeNaIgreja, horaCurta } from "@/lib/equipe/datas";
import { obterPessoa } from "@/lib/equipe/pessoas";
import { exigirResponsavel, exigirUsuario } from "@/lib/equipe/sessao";
import { primeiroNome, SITUACOES_ABERTAS, type VisitaCompleta } from "@/lib/equipe/tipos";
import { errosPorCampo, lerFormulario, visitaSchema } from "@/lib/equipe/validacao";
import { listarEquipe, obterVisita } from "@/lib/equipe/visitas";
import { enviarOuGuardar } from "@/lib/notificacao/filaWhatsApp";

const NAO_ENCONTRADA = "Esta visita não foi encontrada. Volte para a agenda.";

const agora = () => new Date().toISOString();

function atualizarTelas() {
  revalidatePath("/equipe", "layout");
}

function resumo(visita: VisitaCompleta): string {
  return `${visita.pessoa.nome} — ${diaPorExtenso(visita.data)}, às ${horaCurta(visita.hora)}`;
}

// ---------------------------------------------------------------------------
// Marcar uma visita (toda a equipe) ou mudar (só o responsável)
// ---------------------------------------------------------------------------

export async function salvarVisita(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirUsuario();
  const responsavel = usuario.papel === "responsavel";
  if (formulario.get("visitaId") && !responsavel) {
    return { erro: "Só o responsável muda uma visita. Use “Pedir mudança” na visita." };
  }

  const lido = visitaSchema.safeParse({
    ...lerFormulario(formulario, ["pessoaId", "data", "hora", "endereco", "observacao"]),
    equipe: formulario.getAll("equipe").map(String),
  });
  if (!lido.success) {
    const campos = errosPorCampo(lido.error);
    return { erro: Object.values(campos)[0], campos };
  }
  const visita = lido.data;

  const visitaId = String(formulario.get("visitaId") ?? "");
  const anterior = visitaId ? await obterVisita(visitaId) : null;
  if (visitaId && (!anterior || ["realizada", "cancelada"].includes(anterior.situacao))) {
    return { erro: NAO_ENCONTRADA };
  }

  const hoje = hojeNaIgreja();
  if (visita.data < hoje) return { erro: "Este dia já passou. Escolha outro." };

  const pessoa = await obterPessoa(anterior?.pessoa_id ?? visita.pessoaId);
  if (!pessoa) return { erro: "Escolha quem será visitado." };
  if (!anterior && !pessoa.pediu_visita_em && formulario.get("aceitouVisita") !== "sim") {
    return { erro: "Confirme que a pessoa aceitou receber a visita." };
  }
  if (!anterior && ehMenor(pessoa.data_nascimento, hoje) && formulario.get("comResponsavel") !== "sim") {
    return { erro: "Menor de 18 anos só é visitado com o responsável presente. Confirme isso." };
  }

  const ativos = new Set(
    (await listarEquipe()).filter((m) => m.ativo && !m.criador).map((m) => m.id)
  );
  const escolhidos = [...new Set(visita.equipe)].filter((id) => ativos.has(id));
  if (escolhidos.length === 0) return { erro: "Escolha pelo menos uma pessoa para ir." };

  const registro = {
    data: visita.data,
    hora: visita.hora.slice(0, 5),
    endereco: visita.endereco,
    observacao: visita.observacao,
  };
  const mudouQuando =
    !anterior ||
    anterior.situacao === "remarcar" ||
    anterior.data !== registro.data ||
    anterior.hora.slice(0, 5) !== registro.hora ||
    anterior.endereco !== registro.endereco;

  let id = anterior?.id;
  if (!id) {
    const criada = dados(
      await banco()
        .from("visitas")
        .insert({ ...registro, pessoa_id: pessoa.id, criado_por: usuario.id })
        .select("id")
        .single()
    ) as { id: string };
    id = criada.id;
  } else {
    dados(
      await banco()
        .from("visitas")
        .update({
          ...registro,
          // Mudou dia, hora ou lugar: a pessoa precisa confirmar de novo (RN02).
          ...(mudouQuando ? { situacao: "marcada", lembrete_enviado_em: null } : {}),
          updated_at: agora(),
        })
        .eq("id", id)
    );
  }

  const jaEscalados = anterior?.equipe ?? [];
  const retirados = jaEscalados.filter((e) => !escolhidos.includes(e.equipe_id));
  const novos = escolhidos.filter((m) => !jaEscalados.some((e) => e.equipe_id === m));

  if (retirados.length > 0) {
    dados(
      await banco()
        .from("visita_responsaveis")
        .delete()
        .eq("visita_id", id)
        .in(
          "equipe_id",
          retirados.map((e) => e.equipe_id)
        )
    );
  }
  if (novos.length > 0) {
    dados(
      await banco()
        .from("visita_responsaveis")
        .insert(novos.map((equipe_id) => ({ visita_id: id, equipe_id })))
    );
  }
  if (anterior && mudouQuando) {
    dados(
      await banco()
        .from("visita_responsaveis")
        .update({ resposta: "pendente", respondeu_em: null })
        .eq("visita_id", id)
    );
  }
  await registrar(usuario.id, anterior ? "visita alterada" : "visita marcada", id);

  const salva = (await obterVisita(id))!;
  after(async () => {
    await avisarEscalados(
      "marcada",
      salva,
      salva.equipe.filter((e) => novos.includes(e.equipe_id))
    );
    if (anterior && mudouQuando) {
      await avisarEscalados(
        "mudou",
        salva,
        salva.equipe.filter((e) => !novos.includes(e.equipe_id))
      );
    }
    await avisarEscalados("retirado", salva, retirados);
    // Visita marcada por um visitador: os responsáveis ficam sabendo.
    if (!anterior && !responsavel) {
      await avisarResponsaveis(
        `📅 ${primeiroNome(usuario.nome)} marcou uma visita:\n${resumo(salva)}`,
        `/equipe/visitas/${id}`
      );
    }
  });

  atualizarTelas();
  redirect(`/equipe/visitas/${id}?aviso=${anterior ? "alterada" : "marcada"}`);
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

export async function responderVisita(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirUsuario();
  const resposta = formulario.get("resposta");
  if (resposta !== "vou" && resposta !== "nao_posso") return { erro: "Escolha uma resposta." };

  const visita = await obterVisita(String(formulario.get("visitaId") ?? ""));
  const escala = visita?.equipe.find((e) => e.equipe_id === usuario.id);
  if (!visita || !escala || !SITUACOES_ABERTAS.includes(visita.situacao)) {
    return { erro: NAO_ENCONTRADA };
  }

  dados(
    await banco()
      .from("visita_responsaveis")
      .update({ resposta, respondeu_em: agora() })
      .eq("visita_id", visita.id)
      .eq("equipe_id", usuario.id)
  );
  if (resposta === "nao_posso" && escala.resposta !== "nao_posso") {
    after(() =>
      avisarResponsaveis(
        `⚠️ *${usuario.nome}* não pode ir à visita:\n${resumo(visita)}`,
        `/equipe/visitas/${visita.id}`
      )
    );
  }
  atualizarTelas();
  return { ok: resposta === "vou" ? "Obrigado! Anotamos que você vai." : "Anotado. O responsável será avisado." };
}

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
  if (visita.data > hojeNaIgreja()) return { erro: "O dia desta visita ainda não chegou." };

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
  const situacao = resultado === "realizada" ? "realizada" : "remarcar";
  dados(
    await banco().from("visitas").update({ situacao, updated_at: agora() }).eq("id", visita.id)
  );
  await registrar(usuario.id, "relato registrado", visita.id);
  if (situacao === "remarcar") {
    after(() =>
      avisarResponsaveis(`🔁 Visita para remarcar:\n${resumo(visita)}`, `/equipe/visitas/${visita.id}`)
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
      `✋ *${usuario.nome}* pediu uma mudança:\n${resumo(visita)}\n\n"${pedido}"`,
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
        `Seu pedido de mudança foi ${decisao === "aprovado" ? "*aprovado*" : "*recusado*"}:\n${resumo(visita)}`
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
