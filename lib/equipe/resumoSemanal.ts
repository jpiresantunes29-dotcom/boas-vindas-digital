import "server-only";
import { listarAniversariantes } from "@/lib/equipe/aniversarios";
import { banco, dados } from "@/lib/equipe/banco";
import { somarDias } from "@/lib/equipe/datas";
import { emailsDosResponsaveis } from "@/lib/equipe/emailsEquipe";
import { SITUACOES_ABERTAS } from "@/lib/equipe/tipos";
import { listarVisitas } from "@/lib/equipe/visitas";
import { obterUrlSite } from "@/lib/seo/siteUrl";
import { destinatariosDaIgreja, enviarEmail } from "@/lib/notificacao/enviarEmail";
import { emailResumoSemanal, type DadosResumo } from "@/lib/notificacao/resumoEAlerta";

// ---------------------------------------------------------------------------
// Resumo da semana para os responsáveis (segunda de manhã, pela tarefa diária)
// ---------------------------------------------------------------------------

export async function juntarResumo(hoje: string): Promise<DadosResumo> {
  const desde = somarDias(hoje, -7);
  const desdeIso = `${desde}T00:00:00-03:00`;
  const [visitantes, membros, feitas, proximas, esperando, aniversariantes, falhas] = await Promise.all([
    banco().from("visitantes").select("nome, celular, recorrente").gte("created_at", desdeIso).order("created_at"),
    banco().from("pessoas").select("nome").eq("tipo", "membro").gte("created_at", desdeIso).order("nome"),
    listarVisitas({ de: desde, ate: hoje, situacoes: ["realizada"] }),
    listarVisitas({ de: hoje, ate: somarDias(hoje, 7), situacoes: SITUACOES_ABERTAS }),
    listarVisitas({ situacoes: ["aguardando"] }),
    listarAniversariantes(hoje, somarDias(hoje, 7)),
    banco().from("fila_whatsapp").select("id", { count: "exact", head: true }).eq("situacao", "desistiu").gte("created_at", desdeIso),
  ]);
  const linhasVisitantes = dados(visitantes) as { nome: string; celular: string; recorrente: boolean }[];
  const novos = new Map<string, string>();
  for (const v of linhasVisitantes) if (!v.recorrente) novos.set(v.celular, v.nome);

  return {
    hoje,
    urlSistema: `${obterUrlSite()}/equipe`,
    visitantesNovos: [...novos.values()],
    visitantesQueVoltaram: linhasVisitantes.filter((v) => v.recorrente).length,
    membrosNovos: (dados(membros) as { nome: string }[]).map((m) => m.nome),
    visitasFeitas: feitas.map((v) => v.pessoa.nome),
    proximasVisitas: proximas
      .filter((v) => v.data && v.hora)
      .map((v) => ({ nome: v.pessoa.nome, data: v.data!, hora: v.hora! })),
    esperandoCasal: esperando.map((v) => v.pessoa.nome),
    aniversariantes: aniversariantes.map((a) => ({ nome: a.pessoa.nome, dia: a.dia })),
    mensagensQueFalharam: falhas.count ?? 0,
  };
}

/** Devolve quantos e-mails saíram. */
export async function enviarResumoSemanal(hoje: string): Promise<number> {
  const para = await emailsDosResponsaveis({ comCriador: true });
  const destinos = para.length ? para : destinatariosDaIgreja();
  if (destinos.length === 0) return 0;
  const { html, texto } = emailResumoSemanal(await juntarResumo(hoje));
  const data = hoje.split("-").reverse().join("/");
  let enviados = 0;
  for (const email of destinos) {
    if (await enviarEmail({ para: email, assunto: `Resumo da semana — ${data}`, html, texto })) enviados++;
  }
  return enviados;
}
