import { diaPorExtenso, horaCurta, idade } from "@/lib/equipe/datas";
import { primeiroNome, type Pessoa, type Visita } from "@/lib/equipe/tipos";
import { formatarCelular, linkWhatsAppVisitante } from "@/lib/notificacao/fichaVisitante";

// Textos puros (sem banco) das mensagens dos pedidos de visita.

type VisitaDoTexto = Pick<Visita, "data" | "hora" | "endereco" | "observacao"> & { pessoa: Pessoa };

const ola = (nome: string) => `Oi, ${primeiroNome(nome)}! 👋`;

/** "na sexta-feira, 18 de dezembro, às 19h30" (ou "no sábado…", "no domingo…"). */
export function quandoFalado(data: string, hora: string): string {
  const dia = diaPorExtenso(data);
  return `${/^(sábado|domingo)/.test(dia) ? "no" : "na"} ${dia}, às ${horaCurta(hora)}`;
}

// ---------------------------------------------------------------------------
// Ficha da pessoa visitada (em lista, como a ficha do visitante)
// ---------------------------------------------------------------------------

export function fichaDaVisita(visita: VisitaDoTexto, hoje: string): string {
  const { pessoa } = visita;
  const linhas = [
    `*Nome:* ${pessoa.nome}`,
    `*É:* ${pessoa.tipo === "membro" ? "Membro" : "Visitante"}`,
    pessoa.celular && `*Celular:* ${formatarCelular(pessoa.celular)}`,
    pessoa.data_nascimento && `*Idade:* ${idade(pessoa.data_nascimento, hoje)} anos`,
    `*Endereço:* ${visita.endereco}`,
    pessoa.pedido_oracao && `*Pedido de oração:*\n${pessoa.pedido_oracao}`,
    visita.observacao && `*Recado:* ${visita.observacao}`,
  ];
  return linhas.filter(Boolean).join("\n");
}

// ---------------------------------------------------------------------------
// Para os casais
// ---------------------------------------------------------------------------

export function textoNovoPedido(visita: VisitaDoTexto, nome: string, link: string, hoje: string): string {
  return [
    ola(nome),
    "Chegou um pedido de visita 🏠 Esta é a ficha:",
    fichaDaVisita(visita, hoje),
    `Vocês podem ir? O primeiro casal que tocar em *Nós vamos* fica com a visita:\n${link}`,
  ].join("\n\n");
}

export function textoLembretePedido(visita: VisitaDoTexto, nome: string, link: string): string {
  return [
    ola(nome),
    `O pedido de visita para *${visita.pessoa.nome}* ainda está esperando um casal ⏳`,
    `Se vocês puderem ir, toque em *Nós vamos*:\n${link}`,
  ].join("\n\n");
}

export function textoJaTemCasal(visita: VisitaDoTexto, nome: string): string {
  return [
    ola(nome),
    `A visita para *${visita.pessoa.nome}* já tem visitadores ✅`,
    "Obrigado pela disponibilidade! 🙏",
  ].join("\n\n");
}

function comoFalar(pessoa: Pessoa): string {
  return pessoa.celular
    ? `O celular de ${primeiroNome(pessoa.nome)} é ${formatarCelular(pessoa.celular)}. Toque aqui para abrir a conversa:\n${linkWhatsAppVisitante(pessoa.celular)}`
    : `${primeiroNome(pessoa.nome)} não tem celular na ficha. Falem com o responsável para combinar.`;
}

export function textoCasalFicou(
  visita: VisitaDoTexto,
  nome: string,
  link: string,
  hoje: string,
  escolhidoPeloResponsavel = false
): string {
  return [
    ola(nome),
    escolhidoPeloResponsavel
      ? `O responsável escolheu vocês para a visita a *${visita.pessoa.nome}* 🙌`
      : `Vocês ficaram com a visita a *${visita.pessoa.nome}* 🙌`,
    fichaDaVisita(visita, hoje),
    `Agora é só combinar o dia com ${primeiroNome(visita.pessoa.nome)}. ${comoFalar(visita.pessoa)}`,
    `Depois de combinar, marque o dia e a hora aqui:\n${link}`,
  ].join("\n\n");
}

export function textoDiaMarcado(visita: VisitaDoTexto, nome: string, link: string): string {
  return [
    ola(nome),
    `A visita a *${visita.pessoa.nome}* ficou marcada ${quandoFalado(visita.data!, visita.hora!)}, no endereço ${visita.endereco} 📅`,
    "Na véspera, vocês recebem um lembrete.",
    `Os detalhes estão aqui:\n${link}`,
  ].join("\n\n");
}

export function textoLembreteMarcarDia(visita: VisitaDoTexto, nome: string, link: string): string {
  return [
    ola(nome),
    `Passando para lembrar da visita a *${visita.pessoa.nome}* 🏠 Ainda falta marcar o dia.`,
    `Quando combinarem com ${primeiroNome(visita.pessoa.nome)}, marquem aqui:\n${link}`,
  ].join("\n\n");
}

// ---------------------------------------------------------------------------
// Para os responsáveis (o cumprimento e o link entram em comLink)
// ---------------------------------------------------------------------------

export const TEXTOS_PEDIDOS_RESPONSAVEIS = {
  semCasal: (visita: VisitaDoTexto) =>
    `O pedido de visita para *${visita.pessoa.nome}* está há 3 dias sem casal ⚠️\n\nQue tal escolher um casal para ir? Dá para fazer por aqui:`,
  desistiu: (casal: string, visita: VisitaDoTexto) =>
    `${casal} não vai conseguir fazer a visita a *${visita.pessoa.nome}*. O pedido voltou para todos os casais.\n\nDá para acompanhar por aqui:`,
};
