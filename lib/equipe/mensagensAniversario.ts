import { ehMenor } from "@/lib/equipe/datas";
import { primeiroNome, type Pessoa } from "@/lib/equipe/tipos";

// Regras puras dos parabéns (sem banco), usadas na tela e no envio diário.

export const TEXTOS_PADRAO = {
  visitante:
    "Feliz aniversário, {nome}! Pedimos a Deus que abençoe o seu novo ano. Será uma alegria receber você de novo.\n\nFamília Aliança Cristã Curitiba",
  membro:
    "Feliz aniversário, {nome}! Sua igreja agradece a Deus pela sua vida e ora por você neste novo ano.\n\nFamília Aliança Cristã Curitiba",
};

export type Textos = typeof TEXTOS_PADRAO;

export function montarParabens(textos: Textos, pessoa: Pick<Pessoa, "nome" | "tipo">): string {
  return textos[pessoa.tipo].replaceAll("{nome}", primeiroNome(pessoa.nome));
}

/** Por que a pessoa não pode receber a mensagem automática (ou null se pode). */
export function impedimento(pessoa: Pessoa, hoje: string): string | null {
  // Quem pediu em particular para não receber: a tela não diz o motivo.
  if (pessoa.parou_mensagens_em || !pessoa.receber_mensagens) return "Não recebe mensagens automáticas";
  if (ehMenor(pessoa.data_nascimento, hoje) && !pessoa.autorizacao_responsavel) {
    return "Menor de idade sem autorização do responsável";
  }
  if (!pessoa.celular) return "Sem WhatsApp cadastrado";
  return null;
}
