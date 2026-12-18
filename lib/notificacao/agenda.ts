// Evento de agenda das visitas: arquivo .ics (iPhone, Outlook, Gmail) e link do Google Agenda.

export type EventoVisita = {
  visitaId: string;
  /** "AAAA-MM-DD" e "HH:MM[:SS]", no horário de Curitiba. */
  data: string;
  hora: string;
  titulo: string;
  endereco: string;
  descricao: string;
};

/** Curitiba não tem horário de verão desde 2019: sempre UTC−3. */
const FUSO = "-03:00";
const DURACAO_MIN = 90;

function inicioEFim(evento: Pick<EventoVisita, "data" | "hora">): [Date, Date] {
  const inicio = new Date(`${evento.data}T${evento.hora.slice(0, 5)}:00${FUSO}`);
  return [inicio, new Date(inicio.getTime() + DURACAO_MIN * 60_000)];
}

/** 2026-12-18T22:30:00Z → "20261218T223000Z". */
function utc(data: Date): string {
  return data.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** Texto dentro do .ics: escapa vírgula, ponto e vírgula, barra e quebras de linha. */
function escaparIcs(texto: string): string {
  return texto.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Linhas do .ics têm no máximo 75 bytes; o resto continua na linha de baixo, com um espaço. */
function dobrar(linha: string): string {
  const partes: string[] = [];
  let atual = "";
  for (const letra of linha) {
    if (Buffer.byteLength(atual + letra) > 73) {
      partes.push(atual);
      atual = " ";
    }
    atual += letra;
  }
  partes.push(atual);
  return partes.join("\r\n");
}

/**
 * O mesmo UID para a mesma visita: quando ela muda, o evento na agenda é
 * atualizado (SEQUENCE maior); quando é cancelada, some (METHOD:CANCEL).
 */
export function arquivoDaAgenda(evento: EventoVisita, cancelada = false, agora = new Date()): string {
  const [inicio, fim] = inicioEFim(evento);
  const linhas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Alianca Crista Curitiba//Visitas//PT",
    "CALSCALE:GREGORIAN",
    `METHOD:${cancelada ? "CANCEL" : "PUBLISH"}`,
    "BEGIN:VEVENT",
    `UID:visita-${evento.visitaId}@aliancacristacuritiba`,
    `SEQUENCE:${Math.floor(agora.getTime() / 1000)}`,
    `DTSTAMP:${utc(agora)}`,
    `DTSTART:${utc(inicio)}`,
    `DTEND:${utc(fim)}`,
    `SUMMARY:${escaparIcs(evento.titulo)}`,
    `LOCATION:${escaparIcs(evento.endereco)}`,
    `DESCRIPTION:${escaparIcs(evento.descricao)}`,
    `STATUS:${cancelada ? "CANCELLED" : "CONFIRMED"}`,
    ...(cancelada
      ? []
      : ["BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Visita em 1 hora", "TRIGGER:-PT1H", "END:VALARM"]),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return linhas.map(dobrar).join("\r\n") + "\r\n";
}

/** Abre o Google Agenda já com a visita preenchida (funciona no celular e no computador). */
export function linkGoogleAgenda(evento: EventoVisita): string {
  const [inicio, fim] = inicioEFim(evento);
  const parametros = new URLSearchParams({
    action: "TEMPLATE",
    text: evento.titulo,
    dates: `${utc(inicio)}/${utc(fim)}`,
    location: evento.endereco,
    details: evento.descricao,
    ctz: "America/Sao_Paulo",
  });
  return `https://calendar.google.com/calendar/render?${parametros.toString()}`;
}
