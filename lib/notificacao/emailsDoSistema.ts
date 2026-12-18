import "server-only";
import { IGREJA, linkWhatsApp } from "@/lib/config/igreja";
import type { SituacaoAnterior } from "@/lib/equipe/pessoas";
import { primeiroNome } from "@/lib/equipe/tipos";
import type { VisitanteValidado } from "@/lib/validacao/visitanteSchema";
import { arquivoDaAgenda, linkGoogleAgenda, type EventoVisita } from "@/lib/notificacao/agenda";
import { emailValido, enviarEmail, enviarNoModelo, enviarParaIgreja, type Anexo } from "@/lib/notificacao/enviarEmail";
import {
  AVISO_VIROU_MEMBRO,
  fichaMembro,
  montarMensagemMembro,
  montarMensagemVisitante,
  TITULO_FICHA_MEMBRO,
  type FichaMembro,
} from "@/lib/notificacao/enviarWhatsApp";
import { AVISO_RECORRENTE, formatarCelular, linkWhatsAppVisitante, montarFichaVisitante } from "@/lib/notificacao/fichaVisitante";
import { blocosDoWhatsApp, montarEmail, type Bloco, type DadosEmail, type LinhaFicha } from "@/lib/notificacao/modeloEmail";

// Os e-mails que acompanham as mensagens de WhatsApp. Todos são best-effort: nunca lançam.

function quandoFoi(agora: Date): string {
  const data = agora.toLocaleDateString("pt-BR", { timeZone: IGREJA.fusoHorario });
  const hora = agora.toLocaleTimeString("pt-BR", { timeZone: IGREJA.fusoHorario, hour: "2-digit", minute: "2-digit" });
  return `Cadastro feito em ${data}, às ${hora}.`;
}

/** Tira o "Oi, Fulano! 👋" do começo: no e-mail, o título já cumprimenta. */
export function semCumprimento(texto: string): string {
  return texto.replace(/^Oi[^\n]*\n+/, "");
}

// ---------------------------------------------------------------------------
// Fichas para a igreja (os mesmos e-mails que recebem a cópia de segurança)
// ---------------------------------------------------------------------------

export function emailFichaVisitante(dados: VisitanteValidado, recorrente: boolean, agora = new Date()) {
  const linhas: LinhaFicha[] = montarFichaVisitante(dados).map(({ rotulo, valor, link }) =>
    rotulo === "Celular"
      ? { rotulo, valor: formatarCelular(valor), link }
      : rotulo === "E-mail"
        ? { rotulo, valor, link: `mailto:${valor}` }
        : { rotulo, valor }
  );
  const blocos: Bloco[] = [
    { tipo: "texto", texto: quandoFoi(agora) },
    { tipo: "ficha", linhas },
    ...(recorrente ? [{ tipo: "destaque", texto: `⟳ ${AVISO_RECORRENTE}` } as Bloco] : []),
    {
      tipo: "botoes",
      botoes: [{ rotulo: `Falar com ${primeiroNome(dados.nome)} no WhatsApp`, url: linkWhatsAppVisitante(dados.celular) }],
    },
  ];
  return montarEmail({
    selo: "Ficha de visitante",
    titulo: recorrente ? "Visitante voltou" : "Novo visitante",
    publico: false,
    blocos,
  });
}

/** Avisa a igreja por e-mail a cada cadastro de visitante. */
export async function notificarNovoVisitante(dados: VisitanteValidado, recorrente: boolean): Promise<void> {
  const assunto = recorrente ? `Visitante recorrente: ${dados.nome}` : `Novo visitante: ${dados.nome}`;
  const email = emailFichaVisitante(dados, recorrente);
  await enviarParaIgreja(() => ({ assunto, ...email }));
}

export function emailFichaMembro(membro: FichaMembro, antes: SituacaoAnterior, agora = new Date()) {
  const linhas: LinhaFicha[] = fichaMembro(membro);
  return montarEmail({
    selo: "Ficha de membro",
    titulo: TITULO_FICHA_MEMBRO[antes],
    publico: false,
    blocos: [
      { tipo: "texto", texto: quandoFoi(agora) },
      { tipo: "ficha", linhas },
      ...(antes === "visitante" ? [{ tipo: "destaque", texto: `⟳ ${AVISO_VIROU_MEMBRO}` } as Bloco] : []),
      {
        tipo: "botoes",
        botoes: [{ rotulo: `Falar com ${primeiroNome(membro.nome)} no WhatsApp`, url: linkWhatsAppVisitante(membro.celular) }],
      },
    ],
  });
}

export async function notificarNovoMembroPorEmail(membro: FichaMembro, antes: SituacaoAnterior): Promise<void> {
  const assunto = `${TITULO_FICHA_MEMBRO[antes]}: ${membro.nome.trim()}`;
  const email = emailFichaMembro(membro, antes);
  await enviarParaIgreja(() => ({ assunto, ...email }));
}

// ---------------------------------------------------------------------------
// Boas-vindas para quem preencheu o formulário
// ---------------------------------------------------------------------------

export function dadosBoasVindas(nome: string, tipo: "visitante" | "membro"): { assunto: string; email: DadosEmail } {
  const texto = tipo === "visitante" ? montarMensagemVisitante(nome) : montarMensagemMembro(nome);
  const whatsapp = IGREJA.whatsapp[0];
  return {
    assunto:
      tipo === "visitante"
        ? `Que alegria ter você na ${IGREJA.nome}!`
        : "Recebemos o seu cadastro de membro",
    email: {
      selo: tipo === "visitante" ? "Boas-vindas" : "Cadastro de membro",
      titulo: tipo === "visitante" ? `Que alegria ter você aqui, ${primeiroNome(nome)}!` : `Obrigado, ${primeiroNome(nome)}!`,
      publico: true,
      blocos: [
        ...blocosDoWhatsApp(semCumprimento(texto)),
        { tipo: "texto", texto: "*Nossos cultos*" },
        { tipo: "cultos" },
        { tipo: "botoes", botoes: [{ rotulo: "Falar com a igreja no WhatsApp", url: linkWhatsApp(whatsapp.numero) }] },
      ],
    },
  };
}

export async function boasVindasPorEmail(nome: string, email: string | null | undefined, tipo: "visitante" | "membro") {
  if (!emailValido(email)) return;
  const { assunto, email: dados } = dadosBoasVindas(nome, tipo);
  await enviarNoModelo(email, assunto, dados);
}

// ---------------------------------------------------------------------------
// Avisos da equipe (a partir do texto do WhatsApp)
// ---------------------------------------------------------------------------

export type AvisoEquipe = {
  assunto: string;
  selo: string;
  titulo: string;
  /** O mesmo texto que vai pelo WhatsApp. */
  mensagem: string;
  /** Visita com dia: botão do Google Agenda e arquivo .ics. */
  agenda?: { evento: EventoVisita; cancelada?: boolean };
};

export function montarAvisoEquipe(aviso: AvisoEquipe): { html: string; texto: string; anexos: Anexo[] } {
  const blocos = blocosDoWhatsApp(aviso.mensagem);
  const anexos: Anexo[] = [];
  if (aviso.agenda) {
    if (!aviso.agenda.cancelada) {
      // O botão da agenda vem logo depois do primeiro botão (o da visita) ou no fim.
      const agenda: Bloco = {
        tipo: "botoes",
        botoes: [{ rotulo: "Adicionar à agenda", url: linkGoogleAgenda(aviso.agenda.evento), secundario: true }],
      };
      const indice = blocos.findIndex((b) => b.tipo === "botoes");
      if (indice === -1) blocos.push(agenda);
      else blocos.splice(indice + 1, 0, agenda);
    }
    anexos.push({
      filename: aviso.agenda.cancelada ? "visita-cancelada.ics" : "visita.ics",
      content: Buffer.from(arquivoDaAgenda(aviso.agenda.evento, aviso.agenda.cancelada), "utf-8"),
      contentType: "text/calendar; charset=utf-8",
    });
  }
  return { ...montarEmail({ selo: aviso.selo, titulo: aviso.titulo, publico: false, blocos }), anexos };
}

export async function avisarEquipePorEmail(para: string | undefined, aviso: AvisoEquipe): Promise<void> {
  if (!emailValido(para)) return;
  const { html, texto, anexos } = montarAvisoEquipe(aviso);
  await enviarEmail({ para, assunto: aviso.assunto, html, texto, anexos });
}
