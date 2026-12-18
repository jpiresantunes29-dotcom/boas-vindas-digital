import { diaAmigavel, horaCurta } from "@/lib/equipe/datas";
import { montarEmail, type Bloco, type LinhaFicha } from "@/lib/notificacao/modeloEmail";

// Textos puros do resumo semanal (responsáveis) e do alerta técnico (criador do sistema).

// ---------------------------------------------------------------------------
// Resumo semanal
// ---------------------------------------------------------------------------

export type DadosResumo = {
  hoje: string;
  urlSistema: string;
  visitantesNovos: string[];
  visitantesQueVoltaram: number;
  membrosNovos: string[];
  visitasFeitas: string[];
  proximasVisitas: { nome: string; data: string; hora: string }[];
  esperandoCasal: string[];
  aniversariantes: { nome: string; dia: string }[];
  mensagensQueFalharam: number;
};

const lista = (nomes: string[], vazio: string) => (nomes.length ? nomes.map((n) => `• ${n}`).join("\n") : vazio);

function plural(n: number, um: string, varios: string) {
  return `${n} ${n === 1 ? um : varios}`;
}

export function emailResumoSemanal(d: DadosResumo) {
  const numeros: LinhaFicha[] = [
    { rotulo: "Visitantes novos", valor: String(d.visitantesNovos.length) },
    { rotulo: "Visitantes que voltaram", valor: String(d.visitantesQueVoltaram) },
    { rotulo: "Membros cadastrados", valor: String(d.membrosNovos.length) },
    { rotulo: "Visitas feitas", valor: String(d.visitasFeitas.length) },
  ];
  const blocos: Bloco[] = [
    { tipo: "texto", texto: "Oi! Este é o resumo dos últimos 7 dias e do que vem pela frente." },
    { tipo: "ficha", linhas: numeros },
  ];
  if (d.esperandoCasal.length) {
    blocos.push({
      tipo: "destaque",
      texto: `⚠️ ${plural(d.esperandoCasal.length, "pedido de visita ainda espera", "pedidos de visita ainda esperam")} um casal:\n${lista(d.esperandoCasal, "")}`,
    });
  }
  if (d.mensagensQueFalharam > 0) {
    blocos.push({
      tipo: "destaque",
      texto: `⚠️ ${plural(d.mensagensQueFalharam, "mensagem de WhatsApp não chegou", "mensagens de WhatsApp não chegaram")} nesta semana. Vale conferir os números na ficha das pessoas.`,
    });
  }
  blocos.push(
    { tipo: "texto", texto: `*Visitantes novos*\n${lista(d.visitantesNovos, "Nenhum nesta semana.")}` },
    { tipo: "texto", texto: `*Membros cadastrados*\n${lista(d.membrosNovos, "Nenhum nesta semana.")}` },
    {
      tipo: "texto",
      texto: `*Visitas dos próximos 7 dias*\n${lista(
        d.proximasVisitas.map((v) => `${v.nome} — ${diaAmigavel(v.data, d.hoje).toLowerCase()}, às ${horaCurta(v.hora)}`),
        "Nenhuma visita marcada."
      )}`,
    },
    {
      tipo: "texto",
      texto: `*Aniversários dos próximos 7 dias*\n${lista(
        d.aniversariantes.map((a) => `${a.nome} — ${diaAmigavel(a.dia, d.hoje).toLowerCase()}`),
        "Nenhum aniversário."
      )}`,
    },
    { tipo: "botoes", botoes: [{ rotulo: "Abrir o sistema", url: d.urlSistema }] }
  );
  return montarEmail({ selo: "Resumo da semana", titulo: "Como foi a semana", publico: false, blocos });
}

// ---------------------------------------------------------------------------
// Alerta técnico (vai por e-mail porque o problema costuma ser o próprio WhatsApp)
// ---------------------------------------------------------------------------

export type MotivoAlerta = "fora_do_ar" | "desistiu";

export function emailAlertaTecnico(motivo: MotivoAlerta, detalhes: { pendentes: number; erro?: string | null; url: string }) {
  const blocos: Bloco[] =
    motivo === "fora_do_ar"
      ? [
          {
            tipo: "texto",
            texto: `O servidor do WhatsApp não responde há mais de meia hora. ${plural(detalhes.pendentes, "mensagem está esperando", "mensagens estão esperando")} na fila.`,
          },
          {
            tipo: "texto",
            texto: "O sistema continua tentando sozinho por até 8 horas. Se não voltar, confira no Render se o servidor está ligado e se o WhatsApp ainda está conectado.",
          },
        ]
      : [
          {
            tipo: "texto",
            texto: `O sistema desistiu de enviar ${plural(detalhes.pendentes, "mensagem de WhatsApp", "mensagens de WhatsApp")} depois de todas as tentativas.`,
          },
          ...(detalhes.erro ? [{ tipo: "destaque" as const, texto: `Último erro: ${detalhes.erro.slice(0, 300)}` }] : []),
          {
            tipo: "texto",
            texto: "Pode ser um número sem WhatsApp ou o WhatsApp do sistema desconectado. Se forem várias, confira a conexão na Evolution.",
          },
        ];
  blocos.push({ tipo: "botoes", botoes: [{ rotulo: "Abrir o sistema", url: detalhes.url }] });
  return montarEmail({
    selo: "Alerta técnico",
    titulo: motivo === "fora_do_ar" ? "O WhatsApp do sistema está fora do ar" : "Mensagens de WhatsApp não saíram",
    publico: false,
    blocos,
  });
}
