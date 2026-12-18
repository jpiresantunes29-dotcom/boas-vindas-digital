import { horaCurta } from "@/lib/equipe/datas";
import { primeiroNome } from "@/lib/equipe/tipos";

// Regras puras dos convites de culto (sem banco).

export type Culto = {
  id: string;
  nome: string;
  /** 0 = domingo ... 6 = sábado. */
  dia_semana: number;
  horario: string;
  texto_convite: string;
  texto_lembrete: string;
  /** Banco sem a migração 0015: sem estas duas, o e-mail usa o padrão. */
  assunto_email?: string | null;
  /** Vazio = o mesmo texto do convite do WhatsApp. */
  texto_email?: string | null;
  horas_antes: number;
  para_membros: boolean;
  para_visitantes: boolean;
  ativo: boolean;
};

export type MomentoConvite = "convite" | "lembrete";

/** Hora (no fuso da igreja) a partir da qual o convite da manhã pode sair. */
export const HORA_DO_CONVITE = 8;

/** Visitantes recebem convite por este tempo depois da última visita à igreja. */
export const DIAS_DE_VISITANTE = 90;

export const DIAS_DA_SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

export function montarConvite(culto: Culto, momento: MomentoConvite, nome: string): string {
  const texto = momento === "convite" ? culto.texto_convite : culto.texto_lembrete;
  return texto
    .replaceAll("{nome}", primeiroNome(nome))
    .replaceAll("{culto}", culto.nome)
    .replaceAll("{horario}", horaCurta(culto.horario));
}

export const ASSUNTO_CONVITE_PADRAO = "{culto} hoje, às {horario}";

function preencher(texto: string, culto: Culto, nome: string): string {
  return texto
    .replaceAll("{nome}", primeiroNome(nome))
    .replaceAll("{culto}", culto.nome)
    .replaceAll("{horario}", horaCurta(culto.horario));
}

/** O convite por e-mail (só o da manhã; o lembrete fica no WhatsApp). */
export function montarConviteEmail(culto: Culto, nome: string): { assunto: string; texto: string } {
  const proprio = culto.texto_email?.trim();
  return {
    assunto: preencher(culto.assunto_email?.trim() || ASSUNTO_CONVITE_PADRAO, culto, nome),
    texto: proprio ? preencher(proprio, culto, nome) : montarConvite(culto, "convite", nome),
  };
}

/** O próximo dia deste culto, a partir de hoje (inclusive). Datas "AAAA-MM-DD". */
export function proximoDiaDoCulto(culto: Pick<Culto, "dia_semana">, hoje: string): string {
  const base = new Date(`${hoje}T12:00:00Z`);
  const faltam = (culto.dia_semana - base.getUTCDay() + 7) % 7;
  base.setUTCDate(base.getUTCDate() + faltam);
  return base.toISOString().slice(0, 10);
}

/** Minutos desde a meia-noite de "HH:MM[:SS]". */
export function minutosDoDia(hora: string): number {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + m;
}

/**
 * O que precisa sair agora, num dia de culto: o convite (de manhã, a partir das
 * 8h) e o lembrete (algumas horas antes). Nada sai depois que o culto começa.
 */
export function momentosDevidos(culto: Culto, diaDaSemana: number, minutosAgora: number): MomentoConvite[] {
  if (!culto.ativo || diaDaSemana !== culto.dia_semana) return [];
  const inicio = minutosDoDia(culto.horario);
  if (minutosAgora >= inicio) return [];
  const devidos: MomentoConvite[] = [];
  const lembrete = inicio - culto.horas_antes * 60;
  // Já passou da hora do lembrete: só o lembrete, para não chegarem dois juntos.
  if (minutosAgora >= HORA_DO_CONVITE * 60 && minutosAgora < lembrete) devidos.push("convite");
  if (minutosAgora >= lembrete) devidos.push("lembrete");
  return devidos;
}
