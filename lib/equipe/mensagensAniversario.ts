import { primeiroNome, type Pessoa } from "@/lib/equipe/tipos";

// Regras puras dos parabéns (sem banco), usadas na tela e no envio diário.

export const TEXTOS_PADRAO = {
  visitante:
    "Feliz aniversário, {nome}! Pedimos a Deus que abençoe o seu novo ano. Será uma alegria receber você de novo.\n\nFamília Aliança Cristã Curitiba",
  membro:
    "Feliz aniversário, {nome}! Sua igreja agradece a Deus pela sua vida e ora por você neste novo ano.\n\nFamília Aliança Cristã Curitiba",
};

export type Textos = typeof TEXTOS_PADRAO;

/** O e-mail do aniversário: assunto próprio e, se ficar vazio, o mesmo texto do WhatsApp. */
export const EMAIL_PADRAO = {
  assunto_visitante: "Feliz aniversário, {nome}!",
  assunto_membro: "Feliz aniversário, {nome}!",
  texto_visitante: "",
  texto_membro: "",
};

export type TextosEmail = typeof EMAIL_PADRAO;

export function montarParabensEmail(
  textos: Textos,
  email: TextosEmail,
  pessoa: Pick<Pessoa, "nome" | "tipo">
): { assunto: string; texto: string } {
  const nome = primeiroNome(pessoa.nome);
  const proprio = email[`texto_${pessoa.tipo}`].trim();
  return {
    assunto: email[`assunto_${pessoa.tipo}`].replaceAll("{nome}", nome),
    texto: proprio ? proprio.replaceAll("{nome}", nome) : montarParabens(textos, pessoa),
  };
}

export function montarParabens(textos: Textos, pessoa: Pick<Pessoa, "nome" | "tipo">): string {
  return textos[pessoa.tipo].replaceAll("{nome}", primeiroNome(pessoa.nome));
}

/** Por que a pessoa não pode receber a mensagem automática (ou null se pode). */
export function impedimento(pessoa: Pessoa): string | null {
  // Quem pediu em particular para não receber: a tela não diz o motivo.
  if (pessoa.parou_mensagens_em || !pessoa.receber_mensagens) return "Não recebe mensagens automáticas";
  if (!pessoa.celular) return "Sem WhatsApp cadastrado";
  return null;
}
