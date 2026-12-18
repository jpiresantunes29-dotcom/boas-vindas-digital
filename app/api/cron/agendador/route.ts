import { after } from "next/server";
import { cuidarDosConvites } from "@/lib/equipe/cultos";
import { cuidarDosPrazos } from "@/lib/equipe/pedidos";
import { autorizado } from "@/lib/seguranca/agendador";

export const maxDuration = 300;

/**
 * O Supabase (pg_cron) chama a cada 15 minutos (migração 0012): convites de
 * culto na hora certa e os prazos dos pedidos de visita (48h, 72h, 5 dias).
 * Responde na hora e trabalha depois.
 */
export async function POST(pedido: Request) {
  if (!(await autorizado(pedido))) return new Response("Não autorizado", { status: 401 });
  after(async () => {
    // Cada tarefa é independente: a falha de uma não pode impedir a outra.
    const [convites, prazos] = await Promise.allSettled([cuidarDosConvites(), cuidarDosPrazos()]);
    for (const resultado of [convites, prazos]) {
      if (resultado.status === "rejected") console.error("[Agendador]", resultado.reason);
    }
  });
  return new Response("ok", { status: 202 });
}
