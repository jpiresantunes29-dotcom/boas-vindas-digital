import { enviarAniversariosDoDia, esperar } from "@/lib/equipe/aniversarios";
import { cuidarDosConvites } from "@/lib/equipe/cultos";
import { cuidarDosPrazos } from "@/lib/equipe/pedidos";
import { avisarEscalados } from "@/lib/equipe/avisos";
import { banco, dados } from "@/lib/equipe/banco";
import { hojeNaIgreja, somarDias } from "@/lib/equipe/datas";
import { mesmoSegredo } from "@/lib/equipe/senha";
import { SITUACOES_ABERTAS } from "@/lib/equipe/tipos";
import { listarVisitas } from "@/lib/equipe/visitas";
import { montarCopia } from "@/lib/equipe/copia";
import { enviarCopiaPorEmail } from "@/lib/notificacao/enviarEmail";
import { enviarResumoSemanal } from "@/lib/equipe/resumoSemanal";
import { acordarWhatsApp } from "@/lib/notificacao/enviarWhatsApp";
import { limparFila, processarFila } from "@/lib/notificacao/filaWhatsApp";

export const maxDuration = 300;

async function lembrarVisitasDeAmanha(hoje: string) {
  const amanha = somarDias(hoje, 1);
  const visitas = await listarVisitas({ de: amanha, ate: amanha, situacoes: SITUACOES_ABERTAS });
  let lembretes = 0;

  for (const visita of visitas.filter((v) => !v.lembrete_enviado_em)) {
    await avisarEscalados(
      "lembrete",
      visita,
      visita.equipe.filter((e) => e.resposta !== "nao_posso")
    );
    dados(
      await banco()
        .from("visitas")
        .update({ lembrete_enviado_em: new Date().toISOString() })
        .eq("id", visita.id)
    );
    lembretes++;
    await esperar(2_000);
  }
  return lembretes;
}

/** Chamada uma vez por dia pela Vercel (ver vercel.json). */
export async function GET(pedido: Request) {
  const segredo = process.env.CRON_SECRET;
  const recebido = pedido.headers.get("authorization") ?? "";
  if (!segredo || !mesmoSegredo(recebido, `Bearer ${segredo}`)) {
    return new Response("Não autorizado", { status: 401 });
  }

  const hoje = hojeNaIgreja();
  await acordarWhatsApp();
  // Cada tarefa é independente: a falha de uma não pode impedir a outra.
  const [aniversarios, lembretes] = await Promise.allSettled([
    enviarAniversariosDoDia(hoje),
    lembrarVisitasDeAmanha(hoje),
  ]);
  for (const resultado of [aniversarios, lembretes]) {
    if (resultado.status === "rejected") console.error("[Tarefa diária]", resultado.reason);
  }
  // Reserva do agendador de 15 em 15 minutos: se ele falhar, convites e prazos andam uma vez por dia.
  await cuidarDosConvites().catch((erro) => console.error("[Tarefa diária] Convites:", erro));
  await cuidarDosPrazos().catch((erro) => console.error("[Tarefa diária] Prazos:", erro));
  dados(await banco().from("sessoes").delete().lt("expira_em", new Date().toISOString()));
  // Reserva: se o agendador do Supabase falhar, a fila ainda anda uma vez por dia.
  await processarFila().catch((erro) => console.error("[Tarefa diária] Fila:", erro));
  await limparFila().catch((erro) => console.error("[Tarefa diária] Limpeza da fila:", erro));

  // Domingo: cópia de segurança por e-mail, porque o banco gratuito não guarda cópias.
  const domingo = new Date(`${hoje}T12:00:00Z`).getUTCDay() === 0;
  const copia = domingo
    ? await montarCopia()
        .then((texto) => enviarCopiaPorEmail(texto, hoje))
        .catch((erro) => {
          console.error("[Tarefa diária] Cópia semanal:", erro);
          return 0;
        })
    : null;

  // Segunda: resumo da semana para os responsáveis.
  const segunda = new Date(`${hoje}T12:00:00Z`).getUTCDay() === 1;
  const resumo = segunda
    ? await enviarResumoSemanal(hoje).catch((erro) => {
        console.error("[Tarefa diária] Resumo semanal:", erro);
        return 0;
      })
    : null;

  const falhou = aniversarios.status === "rejected" || lembretes.status === "rejected";
  return Response.json(
    {
      hoje,
      aniversarios: aniversarios.status === "fulfilled" ? aniversarios.value : "erro",
      lembretes: lembretes.status === "fulfilled" ? lembretes.value : "erro",
      ...(copia !== null && { copiaPorEmail: copia }),
      ...(resumo !== null && { resumoPorEmail: resumo }),
    },
    { status: falhou ? 500 : 200 }
  );
}
