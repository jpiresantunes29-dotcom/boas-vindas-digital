import "server-only";
import { banco, dados } from "@/lib/equipe/banco";
import type { VisitanteValidado } from "@/lib/validacao/visitanteSchema";
import {
  acordarWhatsApp,
  enviarMensagemWhatsApp,
  montarMensagemResponsavel,
  montarMensagemVisitante,
} from "@/lib/notificacao/enviarWhatsApp";

/**
 * Fila de mensagens de WhatsApp.
 *
 * O servidor de WhatsApp roda num plano gratuito que dorme depois de alguns
 * minutos parado e leva um ou dois minutos para acordar. Uma mensagem que não
 * sai na hora fica guardada no banco; o Supabase (pg_cron) chama a cada dois
 * minutos a rota /api/whatsapp/fila, que acorda o servidor e envia o que estiver
 * pendente. Nada fica ligado à toa: sem mensagem pendente, nada é chamado.
 */

export type ResultadoEnvio = "enviada" | "na_fila" | "falhou";

type ItemFila = {
  id: string;
  destino: string;
  texto: string;
  origem: string | null;
  tentativas: number;
};

// ---------------------------------------------------------------------------
// Regras
// ---------------------------------------------------------------------------

/** Espera antes de cada nova tentativa, em minutos (~8 horas no total). */
export const ESPERAS_MIN = [2, 5, 10, 20, 30, 60, 120, 240];
/** Pausa entre envios, para o WhatsApp não tratar como disparo em massa. */
const PAUSA_MS = 4_000;
/** Mensagens por rodada: cabe com folga no tempo máximo da função. */
const LOTE = 15;
/** Envio que começou e não terminou (função interrompida) volta para a fila. */
const PRESO_MIN = 10;

const minutosDepois = (minutos: number) => new Date(Date.now() + minutos * 60_000).toISOString();
const esperar = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Depois de uma falha passageira, os próximos envios desta mesma execução vão
 * direto para a fila: sem isso, um lote de avisos esperaria 25 segundos em cada
 * mensagem enquanto o servidor acorda.
 */
let foraDoArAte = 0;

// ---------------------------------------------------------------------------
// Enviar agora ou guardar
// ---------------------------------------------------------------------------

/**
 * Tenta enviar na hora. Se o servidor não responder, guarda para enviar depois.
 * `origem` liga a mensagem a um registro que precisa saber o resultado (por
 * exemplo "aniversario:<pessoaId>:<ano>"). `tentarAgora` é para quem apertou
 * um botão: tenta na hora mesmo que outro envio tenha falhado há pouco.
 */
export async function enviarOuGuardar(
  destino: string,
  texto: string,
  origem?: string,
  { tentarAgora = false }: { tentarAgora?: boolean } = {}
): Promise<ResultadoEnvio> {
  if (tentarAgora || Date.now() >= foraDoArAte) {
    const resultado = await enviarMensagemWhatsApp(destino, texto);
    if (resultado.sucesso) {
      foraDoArAte = 0;
      return "enviada";
    }
    if (!resultado.temporario) return "falhou";
    foraDoArAte = Date.now() + 2 * 60_000;
  }

  const { error } = await banco()
    .from("fila_whatsapp")
    .insert({ destino, texto, origem: origem ?? null, tentativas: 1, proxima_em: minutosDepois(ESPERAS_MIN[0]) });
  if (error) {
    console.error("[WhatsApp] Não foi possível guardar a mensagem na fila:", error.message);
    return "falhou";
  }
  console.warn("[WhatsApp] Servidor sem resposta; mensagem guardada para enviar depois.");
  return "na_fila";
}

export async function notificarVisitante(nome: string, celular: string): Promise<void> {
  await enviarOuGuardar(celular, montarMensagemVisitante(nome));
}

/** Ficha completa do novo visitante para um responsável, igual à do e-mail. */
export async function notificarResponsavel(
  visitante: VisitanteValidado,
  recorrente: boolean,
  numeroResponsavel: string
): Promise<void> {
  await enviarOuGuardar(numeroResponsavel, montarMensagemResponsavel(visitante, recorrente));
}

// ---------------------------------------------------------------------------
// Processar a fila
// ---------------------------------------------------------------------------

/** Aniversário enviado pela fila: atualiza a situação mostrada na tela. */
async function avisarOrigem(origem: string | null, erro: string | null) {
  const [tipo, pessoaId, ano] = (origem ?? "").split(":");
  if (tipo !== "aniversario" || !pessoaId || !ano) return;
  dados(
    await banco()
      .from("mensagens")
      .update(
        erro
          ? { situacao: "falhou", erro }
          : { situacao: "enviada", erro: null, enviada_em: new Date().toISOString() }
      )
      .eq("pessoa_id", pessoaId)
      .eq("tipo", "aniversario")
      .eq("ano", Number(ano))
  );
}

async function atualizar(id: string, mudancas: Record<string, unknown>) {
  dados(await banco().from("fila_whatsapp").update(mudancas).eq("id", id));
}

export async function processarFila() {
  const resultado = { enviadas: 0, adiadas: 0, desistencias: 0 };

  dados(
    await banco()
      .from("fila_whatsapp")
      .update({ situacao: "pendente" })
      .eq("situacao", "enviando")
      .lt("tentou_em", minutosDepois(-PRESO_MIN))
  );

  const devidos = dados(
    await banco()
      .from("fila_whatsapp")
      .select("id")
      .eq("situacao", "pendente")
      .lte("proxima_em", new Date().toISOString())
      .order("created_at")
      .limit(LOTE)
  ) as { id: string }[];
  if (devidos.length === 0) return resultado;

  // Reserva antes de enviar: duas rodadas ao mesmo tempo não repetem mensagem.
  const reservados = dados(
    await banco()
      .from("fila_whatsapp")
      .update({ situacao: "enviando", tentou_em: new Date().toISOString() })
      .in("id", devidos.map((d) => d.id))
      .eq("situacao", "pendente")
      .select("id, destino, texto, origem, tentativas")
  ) as ItemFila[];
  // Envia na ordem em que as mensagens chegaram (a mesma da consulta acima).
  const ordem = devidos.map((d) => d.id);
  const itens = reservados.sort((a, b) => ordem.indexOf(a.id) - ordem.indexOf(b.id));
  if (itens.length === 0) return resultado;

  await acordarWhatsApp();

  let servidorFora = false;
  for (const item of itens) {
    if (servidorFora) {
      // Não gasta outra tentativa: só espera o servidor acordar.
      await atualizar(item.id, { situacao: "pendente", proxima_em: minutosDepois(ESPERAS_MIN[0]) });
      resultado.adiadas++;
      continue;
    }

    const envio = await enviarMensagemWhatsApp(item.destino, item.texto);
    const tentativas = item.tentativas + 1;

    if (envio.sucesso) {
      foraDoArAte = 0;
      await atualizar(item.id, { situacao: "enviada", tentativas, erro: null, enviada_em: new Date().toISOString() });
      await avisarOrigem(item.origem, null);
      resultado.enviadas++;
      await esperar(PAUSA_MS);
    } else if (envio.temporario && tentativas <= ESPERAS_MIN.length) {
      await atualizar(item.id, {
        situacao: "pendente",
        tentativas,
        erro: envio.erro ?? null,
        proxima_em: minutosDepois(ESPERAS_MIN[tentativas - 1]),
      });
      resultado.adiadas++;
      servidorFora = true;
    } else {
      await atualizar(item.id, { situacao: "desistiu", tentativas, erro: envio.erro ?? "Falha no envio" });
      await avisarOrigem(item.origem, envio.erro ?? "Falha no envio");
      resultado.desistencias++;
    }
  }

  if (resultado.adiadas + resultado.desistencias > 0) {
    console.warn("[WhatsApp] Fila:", resultado);
  }
  return resultado;
}

/** Mensagens guardam dados pessoais: apaga as já resolvidas depois de 7 dias. */
export async function limparFila() {
  dados(
    await banco()
      .from("fila_whatsapp")
      .delete()
      .in("situacao", ["enviada", "desistiu"])
      .lt("created_at", minutosDepois(-7 * 24 * 60))
  );
}
