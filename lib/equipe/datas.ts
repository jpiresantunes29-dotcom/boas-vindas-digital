import { IGREJA } from "@/lib/config/igreja";

// Datas como texto "AAAA-MM-DD": evita que o fuso faça o dia "voltar".

// ---------------------------------------------------------------------------
// Hoje e contas com dias
// ---------------------------------------------------------------------------

export function hojeNaIgreja(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: IGREJA.fusoHorario }).format(agora);
}

function comoUTC(dia: string): Date {
  const [ano, mes, d] = dia.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1, d));
}

export function somarDias(dia: string, quantidade: number): string {
  const data = comoUTC(dia);
  data.setUTCDate(data.getUTCDate() + quantidade);
  return data.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// Textos para a tela e para as mensagens
// ---------------------------------------------------------------------------

/** "sábado, 12 de dezembro" */
export function diaPorExtenso(dia: string): string {
  return comoUTC(dia).toLocaleDateString("pt-BR", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

/** "Hoje", "Amanhã" ou o dia por extenso com a primeira letra maiúscula. */
export function diaAmigavel(dia: string, hoje: string): string {
  if (dia === hoje) return "Hoje";
  if (dia === somarDias(hoje, 1)) return "Amanhã";
  const extenso = diaPorExtenso(dia);
  return extenso.charAt(0).toUpperCase() + extenso.slice(1);
}

/** "19:30:00" → "19h30"; "09:00" → "9h". */
export function horaCurta(hora: string): string {
  const [h, m] = hora.split(":");
  return m === "00" ? `${Number(h)}h` : `${Number(h)}h${m}`;
}

// ---------------------------------------------------------------------------
// Idade e aniversário
// ---------------------------------------------------------------------------

export function idade(nascimento: string, hoje: string): number {
  const anos = Number(hoje.slice(0, 4)) - Number(nascimento.slice(0, 4));
  return hoje.slice(5) < nascimentoNoAno(nascimento, Number(hoje.slice(0, 4))).slice(5)
    ? anos - 1
    : anos;
}

export function ehMenor(nascimento: string | null, hoje: string): boolean {
  return nascimento !== null && idade(nascimento, hoje) < 18;
}

/** Dia em que o aniversário é comemorado naquele ano (29/02 vira 28/02). */
export function nascimentoNoAno(nascimento: string, ano: number): string {
  const mesDia = nascimento.slice(5);
  const bissexto = (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;
  return `${ano}-${mesDia === "02-29" && !bissexto ? "02-28" : mesDia}`;
}

/** Próximo aniversário a partir de hoje (inclusive). */
export function proximoAniversario(nascimento: string, hoje: string): string {
  const ano = Number(hoje.slice(0, 4));
  const esteAno = nascimentoNoAno(nascimento, ano);
  return esteAno >= hoje ? esteAno : nascimentoNoAno(nascimento, ano + 1);
}
