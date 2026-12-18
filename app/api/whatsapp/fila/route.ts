import { after } from "next/server";
import { autorizado } from "@/lib/seguranca/agendador";
import { processarFila } from "@/lib/notificacao/filaWhatsApp";

export const maxDuration = 300;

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
