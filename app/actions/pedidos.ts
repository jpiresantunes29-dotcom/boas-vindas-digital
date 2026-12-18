"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import type { Estado } from "@/app/actions/equipe/estado";
import { avisarResponsaveis, TEXTOS_RESPONSAVEIS } from "@/lib/equipe/avisos";
import { banco, dados, registrar } from "@/lib/equipe/banco";
import { casalDe, listarCasais } from "@/lib/equipe/casais";
import { hojeNaIgreja } from "@/lib/equipe/datas";
import { assinaturaValida } from "@/lib/equipe/links";
import { desistir, entregarAoCasal, marcarDia, voltarParaCombinar } from "@/lib/equipe/pedidos";
import { obterUsuario } from "@/lib/equipe/sessao";
import { diaEHoraSchema, errosPorCampo, lerFormulario } from "@/lib/equipe/validacao";
import { obterVisita } from "@/lib/equipe/visitas";
import { excedeuLimite } from "@/lib/seguranca/rateLimit";

// Ações do casal: valem pelo link pessoal do WhatsApp (sem senha) ou pela área da equipe.

const NAO_ENCONTRADA = "Esta visita não foi encontrada.";

function atualizarTelas() {
  revalidatePath("/equipe", "layout");
  revalidatePath("/visita", "layout");
}

// ---------------------------------------------------------------------------
// Quem está agindo
// ---------------------------------------------------------------------------

async function identificar(formulario: FormData) {
  const { visitaId, equipeId, assinatura } = lerFormulario(formulario, ["visitaId", "equipeId", "assinatura"]);
  if (excedeuLimite(`pedidos:${equipeId || visitaId}`)) return null;

  let quem: string | null = null;
  let responsavel = false;
  if (assinatura) {
    if (await assinaturaValida(visitaId, equipeId, assinatura)) quem = equipeId;
  } else {
    const usuario = await obterUsuario();
    if (usuario?.ativo) {
      quem = usuario.id;
      responsavel = usuario.papel === "responsavel";
    }
  }
  if (!quem) return null;

  const [visita, casais] = await Promise.all([obterVisita(visitaId), listarCasais()]);
  if (!visita) return null;
  const casal = casalDe(casais, quem);
  const doCasalDaVisita = Boolean(casal && visita.casal_id === casal.id);
  return { quem, responsavel, visita, casal, doCasalDaVisita };
}

// ---------------------------------------------------------------------------
// Nós vamos
// ---------------------------------------------------------------------------

export async function assumirVisita(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const id = await identificar(formulario);
  if (!id) return { erro: NAO_ENCONTRADA };
  if (!id.casal || !id.casal.ativo) {
    return { erro: "Só os casais visitadores podem assumir uma visita. Fale com o responsável." };
  }

  const resultado = await entregarAoCasal(id.visita.id, id.casal);
  if (resultado === "ja_tem_casal") {
    atualizarTelas();
    return { erro: "Outro casal já ficou com esta visita. Obrigado pela disponibilidade!" };
  }
  if (resultado !== "ok") return { erro: NAO_ENCONTRADA };
  await registrar(id.quem, "casal assumiu a visita", id.visita.id);
  atualizarTelas();
  return { ok: "Pronto! A visita é de vocês. Combinem o dia com a pessoa e marquem aqui embaixo." };
}

// ---------------------------------------------------------------------------
// Marcar o dia (depois de combinar com a pessoa)
// ---------------------------------------------------------------------------

export async function marcarDiaDaVisita(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const id = await identificar(formulario);
  if (!id || !(id.doCasalDaVisita || id.responsavel)) return { erro: NAO_ENCONTRADA };

  const lido = diaEHoraSchema.safeParse(lerFormulario(formulario, ["data", "hora"]));
  if (!lido.success) {
    const campos = errosPorCampo(lido.error);
    return { erro: Object.values(campos)[0], campos };
  }
  const { data, hora } = lido.data;
  if (!data || !hora) return { erro: "Escolha o dia e o horário." };
  if (data < hojeNaIgreja()) return { erro: "Este dia já passou. Escolha outro." };

  if (!(await marcarDia(id.visita.id, data, hora))) return { erro: NAO_ENCONTRADA };
  await registrar(id.quem, "dia da visita marcado", id.visita.id);
  atualizarTelas();
  return { ok: "Dia marcado! Vocês recebem a confirmação no WhatsApp e um lembrete na véspera." };
}

// ---------------------------------------------------------------------------
// Não vamos conseguir
// ---------------------------------------------------------------------------

export async function desistirDaVisita(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const id = await identificar(formulario);
  if (!id || !(id.doCasalDaVisita || id.responsavel)) return { erro: NAO_ENCONTRADA };

  after(() => desistir(id.visita.id));
  await registrar(id.quem, "casal desistiu da visita", id.visita.id);
  atualizarTelas();
  return { ok: "Tudo bem! O pedido voltou para os outros casais. Obrigado por avisar." };
}

// ---------------------------------------------------------------------------
// Como foi
// ---------------------------------------------------------------------------

export async function contarComoFoi(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const id = await identificar(formulario);
  if (!id || !(id.doCasalDaVisita || id.responsavel)) return { erro: NAO_ENCONTRADA };
  const { resultado, texto } = lerFormulario(formulario, ["resultado", "texto"]);
  if (resultado !== "realizada" && resultado !== "remarcar") return { erro: "Toque em uma das opções." };
  const visita = id.visita;
  if (!visita.data || visita.data > hojeNaIgreja() || !["marcada", "confirmada"].includes(visita.situacao)) {
    return { erro: "O dia desta visita ainda não chegou." };
  }

  dados(
    await banco()
      .from("relatos")
      .insert({
        visita_id: visita.id,
        equipe_id: id.quem,
        resultado,
        texto: texto.trim().slice(0, 2000) || null,
      })
  );
  if (resultado === "realizada") {
    dados(
      await banco()
        .from("visitas")
        .update({ situacao: "realizada", updated_at: new Date().toISOString() })
        .eq("id", visita.id)
    );
  } else {
    await voltarParaCombinar(visita.id);
    after(() => avisarResponsaveis(TEXTOS_RESPONSAVEIS.remarcar(visita), `/equipe/visitas/${visita.id}`));
  }
  await registrar(id.quem, "relato registrado", visita.id);
  atualizarTelas();
  return {
    ok:
      resultado === "realizada"
        ? "Que bênção! Obrigado por contar."
        : "Anotado. Combinem um novo dia com a pessoa e marquem aqui.",
  };
}
