import "server-only";
import { enviarOuGuardar } from "@/lib/notificacao/filaWhatsApp";
import { obterUrlSite } from "@/lib/seo/siteUrl";
import { diaPorExtenso, horaCurta } from "@/lib/equipe/datas";
import { listarEquipe } from "@/lib/equipe/visitas";
import { primeiroNome, type Escalado, type VisitaCompleta } from "@/lib/equipe/tipos";

// As mensagens nunca levam pedido de oração nem anotações da ficha.

export type MotivoAviso = "marcada" | "mudou" | "cancelada" | "retirado" | "lembrete";

/** "na terça-feira, 20 de maio, às 19h30" (ou "no sábado…", "no domingo…"). */
export function quando(visita: Pick<VisitaCompleta, "data" | "hora">): string {
  const dia = diaPorExtenso(visita.data);
  const artigo = /^(sábado|domingo)/.test(dia) ? "no" : "na";
  return `${artigo} ${dia}, às ${horaCurta(visita.hora)}`;
}

function linkDaVisita(visita: VisitaCompleta): string {
  return `${obterUrlSite()}/equipe/visitas/${visita.id}`;
}

export function textoDoAviso(
  motivo: MotivoAviso,
  visita: VisitaCompleta,
  destinatario: Pick<Escalado, "equipe_id" | "nome">
): string {
  const colegas = visita.equipe
    .filter((e) => e.equipe_id !== destinatario.equipe_id)
    .map((e) => e.nome);
  const pessoa = `*${visita.pessoa.nome}*`;
  const companhia = colegas.length
    ? `Você vai junto com ${colegas.join(", ").replace(/, ([^,]*)$/, " e $1")}.`
    : "Por enquanto, ninguém mais foi escalado com você.";
  const ola = `Oi, ${primeiroNome(destinatario.nome)}! 👋`;

  const corpo: Record<MotivoAviso, string[]> = {
    marcada: [
      `Tem uma visita para você 🏠 Vamos visitar ${pessoa} ${quando(visita)}, no endereço ${visita.endereco}.`,
      companhia,
      `Consegue ir? Toque no link para responder e ver todos os detalhes:\n${linkDaVisita(visita)}`,
    ],
    mudou: [
      `A visita para ${pessoa} mudou 🔄 Agora ela fica ${quando(visita)}, no endereço ${visita.endereco}.`,
      companhia,
      `Confere se você ainda consegue ir e responde por aqui:\n${linkDaVisita(visita)}`,
    ],
    lembrete: [
      `Passando para lembrar ⏰ Amanhã tem a visita para ${pessoa}, ${quando(visita)}, no endereço ${visita.endereco}.`,
      companhia,
      `Os detalhes estão aqui:\n${linkDaVisita(visita)}`,
      "Que Deus abençoe esse encontro! 🙏",
    ],
    retirado: [
      `Passando para avisar que você não precisa mais ir à visita para ${pessoa}, que estava marcada ${quando(visita)}.`,
      "Obrigado pela disponibilidade! 🙏",
    ],
    cancelada: [
      `A visita para ${pessoa}, que estava marcada ${quando(visita)}, foi cancelada ❌ Você não precisa ir.`,
      "Obrigado pela disponibilidade! 🙏",
    ],
  };
  return [ola, ...corpo[motivo]].join("\n\n");
}

// ---------------------------------------------------------------------------
// Textos dos avisos aos responsáveis e a quem pediu mudança
// ---------------------------------------------------------------------------

export function resumo(visita: VisitaCompleta): string {
  return `*${visita.pessoa.nome}*, ${quando(visita)}`;
}

/** Cada texto vem depois de "Oi, Fulano! 👋" e antes do link da tela onde resolver. */
export const TEXTOS_RESPONSAVEIS = {
  visitadorMarcou: (autor: string, visita: VisitaCompleta) =>
    `${primeiroNome(autor)} marcou uma visita 📅 Vai ser para ${resumo(visita)}.\n\nToque no link para conferir os detalhes:`,
  naoPodeIr: (autor: string, visita: VisitaCompleta) =>
    `${autor} avisou que não vai conseguir ir à visita para ${resumo(visita)} ⚠️\n\nTalvez seja preciso chamar outra pessoa. Dá uma olhada aqui:`,
  remarcar: (visita: VisitaCompleta) =>
    `A visita para *${visita.pessoa.nome}*, que estava marcada ${quando(visita)}, precisa ser remarcada 🔁\n\nQuando puder, escolha uma nova data aqui:`,
  pedidoDeMudanca: (autor: string, visita: VisitaCompleta, pedido: string) =>
    `${autor} pediu uma mudança na visita para ${resumo(visita)} ✋ A mensagem foi:\n\n_"${pedido}"_\n\nVocê pode aprovar ou recusar por aqui:`,
};

export function textoRespostaDoPedido(
  decisao: "aprovado" | "recusado",
  visita: VisitaCompleta,
  nome?: string
): string {
  const ola = nome ? `Oi, ${primeiroNome(nome)}! 👋` : "Oi! 👋";
  const resposta =
    decisao === "aprovado"
      ? `O seu pedido de mudança na visita para ${resumo(visita)}, foi *aprovado* ✅\n\nUm responsável vai fazer a alteração, e você recebe um aviso assim que ela mudar.`
      : `O seu pedido de mudança na visita para ${resumo(visita)}, não pôde ser aceito desta vez. A visita continua como estava.\n\nSe precisar, é só falar com um responsável.`;
  return `${ola}\n\n${resposta}`;
}

/** O aviso aos responsáveis começa com o nome de quem recebe e sempre leva o link da tela onde resolver. */
export function comLink(texto: string, caminho: string, nome?: string): string {
  const ola = nome ? `Oi, ${primeiroNome(nome)}! 👋` : "Oi! 👋";
  return `${ola}\n\n${texto}\n${obterUrlSite()}${caminho}`;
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
    await enviarOuGuardar(membro.celular, comLink(texto, caminho, membro.nome));
  }
}
