import { after } from "next/server";
import { banco } from "@/lib/equipe/banco";
import { mesmoSegredo } from "@/lib/equipe/senha";
import { processarFila } from "@/lib/notificacao/filaWhatsApp";

export const maxDuration = 300;

// ---------------------------------------------------------------------------
// Quem pode chamar
// ---------------------------------------------------------------------------

/**
 * O Supabase (pg_cron) manda o token guardado em configuracoes.token_fila,
 * criado pela migração 0005; ninguém precisa digitar nem copiar esse valor.
 * A tarefa diária da Vercel também pode chamar, com o CRON_SECRET.
 */
async function autorizado(pedido: Request): Promise<boolean> {
  const cron = process.env.CRON_SECRET;
  const bearer = pedido.headers.get("authorization") ?? "";
  if (cron && mesmoSegredo(bearer, `Bearer ${cron}`)) return true;

  const recebido = pedido.headers.get("x-token-fila") ?? "";
  if (!recebido) return false;
  const { data } = await banco()
    .from("configuracoes")
    .select("valor")
    .eq("chave", "token_fila")
    .maybeSingle();
  return Boolean(data?.valor) && mesmoSegredo(recebido, data!.valor);
}

// ---------------------------------------------------------------------------
// Rodada da fila
// ---------------------------------------------------------------------------

/** Responde na hora e envia depois: quem chamou não precisa esperar o servidor acordar. */
export async function POST(pedido: Request) {
  if (!(await autorizado(pedido))) return new Response("Não autorizado", { status: 401 });
  after(async () => {
    try {
      await processarFila();
    } catch (erro) {
      console.error("[WhatsApp] Erro ao processar a fila:", erro);
    }
  });
  return new Response("ok", { status: 202 });
}
