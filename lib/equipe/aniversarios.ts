import "server-only";
import { enviarOuGuardar } from "@/lib/notificacao/filaWhatsApp";
import { banco, dados } from "@/lib/equipe/banco";
import { proximoAniversario } from "@/lib/equipe/datas";
import {
  EMAIL_PADRAO,
  impedimento,
  montarParabens,
  montarParabensEmail,
  TEXTOS_PADRAO,
  type Textos,
  type TextosEmail,
} from "@/lib/equipe/mensagensAniversario";
import { emailValido, enviarEmail } from "@/lib/notificacao/enviarEmail";
import { blocosDoWhatsApp, montarEmail } from "@/lib/notificacao/modeloEmail";
import { listarPessoas } from "@/lib/equipe/pessoas";
import type { Pessoa } from "@/lib/equipe/tipos";

export type SituacaoMensagem = { pessoa_id: string; situacao: "enviando" | "na_fila" | "enviada" | "falhou" };

// ---------------------------------------------------------------------------
// Configurações (textos e liga/desliga)
// ---------------------------------------------------------------------------

export async function lerConfiguracoes(): Promise<{ automatico: boolean; textos: Textos; email: TextosEmail }> {
  const linhas = dados(await banco().from("configuracoes").select("chave, valor")) as {
    chave: string;
    valor: string;
  }[];
  const mapa = new Map(linhas.map((l) => [l.chave, l.valor]));
  return {
    // Desligado até alguém ligar na tela: nada sai por engano.
    automatico: mapa.get("envio_automatico") === "ligado",
    textos: {
      visitante: mapa.get("texto_visitante") || TEXTOS_PADRAO.visitante,
      membro: mapa.get("texto_membro") || TEXTOS_PADRAO.membro,
    },
    email: {
      assunto_visitante: mapa.get("email_assunto_visitante") || EMAIL_PADRAO.assunto_visitante,
      assunto_membro: mapa.get("email_assunto_membro") || EMAIL_PADRAO.assunto_membro,
      texto_visitante: mapa.get("email_texto_visitante") ?? EMAIL_PADRAO.texto_visitante,
      texto_membro: mapa.get("email_texto_membro") ?? EMAIL_PADRAO.texto_membro,
    },
  };
}

export async function gravarConfiguracoes(valores: Record<string, string>): Promise<void> {
  dados(
    await banco()
      .from("configuracoes")
      .upsert(
        Object.entries(valores).map(([chave, valor]) => ({ chave, valor })),
        { onConflict: "chave" }
      )
  );
}

// ---------------------------------------------------------------------------
// Aniversariantes
// ---------------------------------------------------------------------------

export type Aniversariante = { pessoa: Pessoa; dia: string };

export async function listarAniversariantes(hoje: string, ate: string): Promise<Aniversariante[]> {
  const pessoas = await listarPessoas();
  return pessoas
    .filter((p) => p.data_nascimento)
    .map((pessoa) => ({ pessoa, dia: proximoAniversario(pessoa.data_nascimento!, hoje) }))
    .filter((a) => a.dia <= ate)
    .sort((a, b) => a.dia.localeCompare(b.dia) || a.pessoa.nome.localeCompare(b.pessoa.nome, "pt-BR"));
}

export async function mensagensDoAno(ano: number, ids: string[]): Promise<Map<string, SituacaoMensagem>> {
  if (ids.length === 0) return new Map();
  const linhas = dados(
    await banco()
      .from("mensagens")
      .select("pessoa_id, situacao")
      .eq("tipo", "aniversario")
      .eq("ano", ano)
      .in("pessoa_id", ids)
  ) as SituacaoMensagem[];
  return new Map(linhas.map((l) => [l.pessoa_id, l]));
}

// ---------------------------------------------------------------------------
// Envio
// ---------------------------------------------------------------------------

/**
 * Reserva o envio antes de mandar: a chave única (pessoa, ano) garante que
 * duas execuções ao mesmo tempo não repitam a mensagem.
 */
async function reservar(pessoaId: string, ano: number, repetirFalha: boolean): Promise<"nova" | "retomada" | false> {
  const { error } = await banco()
    .from("mensagens")
    .insert({ pessoa_id: pessoaId, tipo: "aniversario", ano, situacao: "enviando" });
  if (!error) return "nova";
  if (error.code !== "23505") throw new Error(`Banco de dados: ${error.message}`);
  if (!repetirFalha) return false;

  const retomadas = dados(
    await banco()
      .from("mensagens")
      .update({ situacao: "enviando", erro: null })
      .eq("pessoa_id", pessoaId)
      .eq("tipo", "aniversario")
      .eq("ano", ano)
      .eq("situacao", "falhou")
      .select("id")
  ) as unknown[];
  return retomadas.length > 0 ? "retomada" : false;
}

async function concluir(pessoaId: string, ano: number, resultado: "enviada" | "na_fila" | "falhou") {
  const mudancas = {
    enviada: { situacao: "enviada", erro: null, enviada_em: new Date().toISOString() },
    na_fila: { situacao: "na_fila", erro: null },
    falhou: { situacao: "falhou", erro: "Falha no envio" },
  }[resultado];
  dados(
    await banco()
      .from("mensagens")
      .update(mudancas)
      .eq("pessoa_id", pessoaId)
      .eq("tipo", "aniversario")
      .eq("ano", ano)
  );
}

/** O cartão de aniversário por e-mail. Devolve `true` se saiu. */
export async function enviarParabensPorEmail(
  para: string | null | undefined,
  pessoa: Pick<Pessoa, "nome" | "tipo">,
  textos: Textos,
  email: TextosEmail
): Promise<boolean> {
  if (!emailValido(para)) return false;
  return enviarEmail({ para, ...montarEmailParabens(pessoa, textos, email) });
}

export function montarEmailParabens(pessoa: Pick<Pessoa, "nome" | "tipo">, textos: Textos, email: TextosEmail) {
  const { assunto, texto } = montarParabensEmail(textos, email, pessoa);
  return {
    assunto,
    ...montarEmail({ selo: "Aniversário", titulo: assunto, publico: true, blocos: blocosDoWhatsApp(texto) }),
  };
}

export async function enviarParabens(
  pessoa: Pessoa,
  textos: Textos,
  ano: number,
  repetirFalha = false,
  tentarAgora = false,
  email?: TextosEmail
): Promise<"enviada" | "na_fila" | "falhou" | "ja_enviada"> {
  const reserva = await reservar(pessoa.id, ano, repetirFalha);
  if (!reserva) return "ja_enviada";
  // O e-mail sai uma vez só; repetir uma falha do WhatsApp não repete o e-mail.
  if (email && reserva === "nova") {
    await enviarParabensPorEmail(pessoa.email, pessoa, textos, email).catch((erro) =>
      console.error("[E-mail] Parabéns:", erro)
    );
  }
  const resultado = await enviarOuGuardar(
    pessoa.celular,
    montarParabens(textos, pessoa),
    `aniversario:${pessoa.id}:${ano}`,
    { tentarAgora }
  );
  await concluir(pessoa.id, ano, resultado);
  return resultado;
}

/** Quem enviou pelo próprio celular registra aqui, para o sistema não repetir. */
export async function marcarComoEnviada(pessoaId: string, ano: number): Promise<void> {
  dados(
    await banco()
      .from("mensagens")
      .upsert(
        {
          pessoa_id: pessoaId,
          tipo: "aniversario",
          ano,
          situacao: "enviada",
          erro: null,
          enviada_em: new Date().toISOString(),
        },
        { onConflict: "pessoa_id,tipo,ano" }
      )
  );
}

/** Pausa entre envios, para o WhatsApp não tratar como disparo em massa. */
const PAUSA_MS = 4_000;
/** Teto de segurança: protege o número da igreja de bloqueio e de cadastros falsos. */
const LIMITE_DIARIO = 40;
export const esperar = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function enviarAniversariosDoDia(hoje: string, pausa = PAUSA_MS) {
  const resultado = { enviadas: 0, naFila: 0, falhas: 0 };
  const { automatico, textos, email } = await lerConfiguracoes();
  if (!automatico) return resultado;

  const doDia = (await listarAniversariantes(hoje, hoje)).filter(
    (a) => impedimento(a.pessoa) === null
  );
  const ano = Number(hoje.slice(0, 4));
  for (const { pessoa } of doDia) {
    if (resultado.enviadas + resultado.naFila + resultado.falhas >= LIMITE_DIARIO) break;
    const situacao = await enviarParabens(pessoa, textos, ano, false, false, email);
    if (situacao === "ja_enviada") continue;
    const contador = { enviada: "enviadas", na_fila: "naFila", falhou: "falhas" } as const;
    resultado[contador[situacao]]++;
    // A fila já espera entre envios; a pausa só vale para o que saiu agora.
    // Pausa com variação (4 a 9 s): intervalos sempre iguais parecem disparo automático.
    if (situacao === "enviada") await esperar(pausa + Math.random() * pausa * 1.25);
  }
  return resultado;
}
