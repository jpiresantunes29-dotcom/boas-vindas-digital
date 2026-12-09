import "server-only";
import { enviarOuGuardar } from "@/lib/notificacao/filaWhatsApp";
import { obterUrlSite } from "@/lib/seo/siteUrl";
import { diaPorExtenso, horaCurta } from "@/lib/equipe/datas";
import { listarEquipe } from "@/lib/equipe/visitas";
import { primeiroNome, type Escalado, type VisitaCompleta } from "@/lib/equipe/tipos";

// As mensagens nunca levam pedido de oração nem anotações da ficha.

export type MotivoAviso = "marcada" | "mudou" | "cancelada" | "retirado" | "lembrete";

const TITULOS: Record<MotivoAviso, string> = {
  marcada: "📅 *Nova visita para você*",
  mudou: "🔄 *Uma visita mudou*",
  cancelada: "❌ *Visita cancelada*",
  retirado: "ℹ️ *Você não precisa mais ir a esta visita*",
  lembrete: "⏰ *Lembrete: visita amanhã*",
};

export function textoDoAviso(
  motivo: MotivoAviso,
  visita: VisitaCompleta,
  destinatario: Pick<Escalado, "equipe_id" | "nome">
): string {
  const colegas = visita.equipe
    .filter((e) => e.equipe_id !== destinatario.equipe_id)
    .map((e) => e.nome);
  const linhas = [
    TITULOS[motivo],
    "",
    `Olá, ${primeiroNome(destinatario.nome)}!`,
    `*Quem:* ${visita.pessoa.nome}`,
    `*Quando:* ${diaPorExtenso(visita.data)}, às ${horaCurta(visita.hora)}`,
  ];
  if (motivo === "cancelada" || motivo === "retirado") return linhas.join("\n");

  linhas.push(`*Onde:* ${visita.endereco}`);
  linhas.push(colegas.length ? `*Vai com:* ${colegas.join(", ")}` : "*Vai com:* só você");
  linhas.push("", `Responda se vai e veja os detalhes: ${obterUrlSite()}/equipe/visitas/${visita.id}`);
  return linhas.join("\n");
}

// ---------------------------------------------------------------------------
// Textos dos avisos aos responsáveis e a quem pediu mudança
// ---------------------------------------------------------------------------

export function resumo(visita: VisitaCompleta): string {
  return `${visita.pessoa.nome} — ${diaPorExtenso(visita.data)}, às ${horaCurta(visita.hora)}`;
}

export const TEXTOS_RESPONSAVEIS = {
  visitadorMarcou: (autor: string, visita: VisitaCompleta) =>
    `📅 ${primeiroNome(autor)} marcou uma visita:\n${resumo(visita)}`,
  naoPodeIr: (autor: string, visita: VisitaCompleta) => `⚠️ *${autor}* não pode ir à visita:\n${resumo(visita)}`,
  remarcar: (visita: VisitaCompleta) => `🔁 Visita para remarcar:\n${resumo(visita)}`,
  pedidoDeMudanca: (autor: string, visita: VisitaCompleta, pedido: string) =>
    `✋ *${autor}* pediu uma mudança:\n${resumo(visita)}\n\n"${pedido}"`,
};

export function textoRespostaDoPedido(decisao: "aprovado" | "recusado", visita: VisitaCompleta): string {
  return `Seu pedido de mudança foi ${decisao === "aprovado" ? "*aprovado*" : "*recusado*"}:\n${resumo(visita)}`;
}

/** O aviso aos responsáveis sempre leva o link da tela onde resolver. */
export function comLink(texto: string, caminho: string): string {
  return `${texto}\n\n${obterUrlSite()}${caminho}`;
}

// ---------------------------------------------------------------------------
// Envio
// ---------------------------------------------------------------------------

/** Avisa um por um; devolve quantos envios falharam. */
export async function avisarEscalados(
  motivo: MotivoAviso,
  visita: VisitaCompleta,
  destinatarios: Escalado[] = visita.equipe
): Promise<number> {
  let falhas = 0;
  for (const pessoa of destinatarios) {
    if (!pessoa.celular) continue;
    const resultado = await enviarOuGuardar(pessoa.celular, textoDoAviso(motivo, visita, pessoa));
    if (resultado === "falhou") falhas++;
  }
  return falhas;
}

export async function avisarResponsaveis(texto: string, caminho: string): Promise<void> {
  const equipe = await listarEquipe();
  for (const membro of equipe.filter((m) => m.ativo && m.papel === "responsavel" && !m.criador)) {
    await enviarOuGuardar(membro.celular, comLink(texto, caminho));
  }
}
