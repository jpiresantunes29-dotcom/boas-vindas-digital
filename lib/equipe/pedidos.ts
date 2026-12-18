import "server-only";
import { avisarResponsaveis, eventoDaVisita } from "@/lib/equipe/avisos";
import { banco, dados } from "@/lib/equipe/banco";
import { listarCasais, membrosDoCasal, visitadoresConvidados } from "@/lib/equipe/casais";
import { hojeNaIgreja } from "@/lib/equipe/datas";
import {
  TEXTOS_PEDIDOS_RESPONSAVEIS,
  textoCasalFicou,
  textoDiaMarcado,
  textoJaTemCasal,
  textoLembreteMarcarDia,
  textoLembretePedido,
  textoNovoPedido,
} from "@/lib/equipe/textosPedidos";
import { nomeDoCasal, primeiroNome, type Casal, type VisitaCompleta } from "@/lib/equipe/tipos";
import { listarVisitas, obterVisita } from "@/lib/equipe/visitas";
import { enviarOuGuardar } from "@/lib/notificacao/filaWhatsApp";
import { linkPessoal } from "@/lib/equipe/links";
import { emailsDaEquipe } from "@/lib/equipe/emailsEquipe";
import { avisarEquipePorEmail, type AvisoEquipe } from "@/lib/notificacao/emailsDoSistema";

const agora = () => new Date().toISOString();
const horasAtras = (horas: number) => new Date(Date.now() - horas * 3_600_000).toISOString();

/** Pausa entre os avisos de um mesmo pedido, para não parecer disparo em massa. */
const PAUSA_MS = 3_000;
const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

// ---------------------------------------------------------------------------
// Avisos aos casais
// ---------------------------------------------------------------------------

type Destino = { id: string; nome: string; celular: string };

/** Assunto e título do e-mail que acompanha o WhatsApp; sem isto, vai só o WhatsApp. */
type ComoEmail = (destino: Destino, link: string) => Omit<AvisoEquipe, "mensagem">;

async function avisarCada(
  destinos: Destino[],
  texto: (destino: Destino, link: string) => string,
  visitaId: string,
  comoEmail?: ComoEmail
) {
  const emails = comoEmail ? await emailsDaEquipe(destinos.map((d) => d.id)) : new Map<string, string>();
  for (const [i, destino] of destinos.entries()) {
    const link = await linkPessoal(visitaId, destino.id);
    const mensagem = texto(destino, link);
    if (destino.celular) await enviarOuGuardar(destino.celular, mensagem);
    if (comoEmail) await avisarEquipePorEmail(emails.get(destino.id), { ...comoEmail(destino, link), mensagem });
    if (i < destinos.length - 1) await esperar(PAUSA_MS);
  }
}


/** Manda o pedido (ou o lembrete dele) para os dois de cada casal ativo. */
export async function convidarCasais(
  visita: VisitaCompleta,
  { exceto, lembrete = false }: { exceto?: string | null; lembrete?: boolean } = {}
) {
  const hoje = hojeNaIgreja();
  const destinos = visitadoresConvidados(await listarCasais(), exceto);
  await avisarCada(
    destinos,
    (d, link) =>
      lembrete ? textoLembretePedido(visita, d.nome, link) : textoNovoPedido(visita, d.nome, link, hoje),
    visita.id,
    lembrete
      ? undefined
      : () => ({
          assunto: `Pedido de visita: ${visita.pessoa.nome}`,
          selo: "Pedido de visita",
          titulo: `Vocês podem visitar ${primeiroNome(visita.pessoa.nome)}?`,
        })
  );
}

async function avisarCasalQueFicou(visita: VisitaCompleta, casal: Casal, peloResponsavel: boolean) {
  const hoje = hojeNaIgreja();
  await avisarCada(
    membrosDoCasal(casal),
    (d, link) => textoCasalFicou(visita, d.nome, link, hoje, peloResponsavel),
    visita.id,
    () => ({
      assunto: `A visita a ${visita.pessoa.nome} ficou com vocês`,
      selo: "Visita",
      titulo: peloResponsavel ? "Vocês foram escolhidos para esta visita" : "A visita ficou com vocês",
    })
  );
}

async function avisarQueJaTemCasal(visita: VisitaCompleta, casal: Casal) {
  const destinos = visitadoresConvidados(await listarCasais(), casal.id);
  for (const destino of destinos) {
    await enviarOuGuardar(destino.celular, textoJaTemCasal(visita, destino.nome));
    await esperar(PAUSA_MS);
  }
}

// ---------------------------------------------------------------------------
// Criar um pedido
// ---------------------------------------------------------------------------

export type OrigemPedido = "equipe" | "ficha";

/** Cria o pedido sem dia e sem quem vai. Os casais são avisados depois, por quem chamou. */
export async function criarPedido({
  pessoaId,
  endereco,
  observacao,
  criadoPor,
  origem,
}: {
  pessoaId: string;
  endereco: string;
  observacao: string | null;
  criadoPor: string | null;
  origem: OrigemPedido;
}): Promise<string> {
  const criado = dados(
    await banco()
      .from("visitas")
      .insert({
        pessoa_id: pessoaId,
        endereco,
        observacao,
        criado_por: criadoPor,
        origem,
        situacao: "aguardando",
        data: null,
        hora: null,
      })
      .select("id")
      .single()
  ) as { id: string };
  return criado.id;
}

/** Já existe pedido ou visita em andamento para esta pessoa? */
export async function pedidoEmAndamento(pessoaId: string): Promise<string | null> {
  const linhas = dados(
    await banco()
      .from("visitas")
      .select("id")
      .eq("pessoa_id", pessoaId)
      .in("situacao", ["aguardando", "em_contato", "marcada", "confirmada", "remarcar"])
      .limit(1)
  ) as { id: string }[];
  return linhas[0]?.id ?? null;
}

// ---------------------------------------------------------------------------
// O casal assume, marca o dia ou desiste
// ---------------------------------------------------------------------------

export type ResultadoAssumir = "ok" | "ja_tem_casal" | "sem_casal" | "nao_encontrada";

/**
 * O primeiro casal que confirma fica com a visita. A troca só acontece se o
 * pedido ainda estiver esperando: dois toques ao mesmo tempo, só um ganha.
 * O responsável pode escolher (ou trocar) o casal a qualquer momento antes do dia.
 */
export async function entregarAoCasal(
  visitaId: string,
  casal: Casal,
  { peloResponsavel = false }: { peloResponsavel?: boolean } = {}
): Promise<ResultadoAssumir> {
  if (!casal.ativo) return "sem_casal";
  const anterior = await obterVisita(visitaId);
  if (!anterior) return "nao_encontrada";

  let consulta = banco()
    .from("visitas")
    .update({
      casal_id: casal.id,
      situacao: anterior.data ? anterior.situacao : "em_contato",
      assumida_em: agora(),
      lembrete_data_em: null,
      updated_at: agora(),
    })
    .eq("id", visitaId);
  consulta = peloResponsavel
    ? consulta.in("situacao", ["aguardando", "em_contato", "marcada", "confirmada", "remarcar"])
    : consulta.eq("situacao", "aguardando");
  const trocadas = dados(await consulta.select("id")) as { id: string }[];
  if (trocadas.length === 0) return "ja_tem_casal";

  dados(await banco().from("visita_responsaveis").delete().eq("visita_id", visitaId));
  dados(
    await banco()
      .from("visita_responsaveis")
      .insert(
        membrosDoCasal(casal).map((m) => ({
          visita_id: visitaId,
          equipe_id: m.id,
          resposta: "vou",
          respondeu_em: agora(),
        }))
      )
  );

  const visita = (await obterVisita(visitaId))!;
  await avisarCasalQueFicou(visita, casal, peloResponsavel);
  if (anterior.situacao === "aguardando") await avisarQueJaTemCasal(visita, casal);
  if (anterior.casal && anterior.casal.id !== casal.id) {
    for (const m of membrosDoCasal(anterior.casal)) {
      await enviarOuGuardar(
        m.celular,
        `Oi, ${primeiroNome(m.nome)}! 👋\n\nA visita a *${visita.pessoa.nome}* passou para outro casal. Vocês não precisam mais ir.\n\nObrigado pela disponibilidade! 🙏`
      );
    }
  }
  return "ok";
}

export async function marcarDia(visitaId: string, data: string, hora: string): Promise<boolean> {
  const atualizadas = dados(
    await banco()
      .from("visitas")
      .update({
        data,
        hora,
        situacao: "marcada",
        lembrete_enviado_em: null,
        updated_at: agora(),
      })
      .eq("id", visitaId)
      .in("situacao", ["em_contato", "marcada", "confirmada", "remarcar"])
      .not("casal_id", "is", null)
      .select("id")
  ) as { id: string }[];
  if (atualizadas.length === 0) return false;

  const visita = (await obterVisita(visitaId))!;
  if (visita.casal) {
    await avisarCada(
      membrosDoCasal(visita.casal),
      (d, link) => textoDiaMarcado(visita, d.nome, link),
      visita.id,
      (_d, link) => {
        const evento = eventoDaVisita(visita, link);
        return {
          assunto: `Visita a ${visita.pessoa.nome} marcada`,
          selo: "Visita marcada",
          titulo: `Visita a ${primeiroNome(visita.pessoa.nome)} marcada`,
          ...(evento && { agenda: { evento } }),
        };
      }
    );
  }
  return true;
}

/** O casal não vai conseguir: o pedido volta para todos os outros casais. */
export async function desistir(visitaId: string): Promise<boolean> {
  const visita = await obterVisita(visitaId);
  if (!visita?.casal || !["em_contato", "marcada", "confirmada", "remarcar"].includes(visita.situacao)) {
    return false;
  }
  const casal = visita.casal;
  dados(
    await banco()
      .from("visitas")
      .update({
        casal_id: null,
        situacao: "aguardando",
        data: null,
        hora: null,
        assumida_em: null,
        lembrete_enviado_em: null,
        lembrete_casais_em: null,
        alerta_pastor_em: null,
        lembrete_data_em: null,
        // Conta o prazo de novo a partir de agora.
        created_at: agora(),
        updated_at: agora(),
      })
      .eq("id", visitaId)
  );
  dados(await banco().from("visita_responsaveis").delete().eq("visita_id", visitaId));

  const atualizada = (await obterVisita(visitaId))!;
  await avisarResponsaveis(
    TEXTOS_PEDIDOS_RESPONSAVEIS.desistiu(nomeDoCasal(casal), atualizada),
    `/equipe/visitas/${visitaId}`
  );
  await convidarCasais(atualizada, { exceto: casal.id });
  return true;
}

/** Visita que precisa de outra data: volta para o mesmo casal combinar. */
export async function voltarParaCombinar(visitaId: string) {
  dados(
    await banco()
      .from("visitas")
      .update({
        situacao: "em_contato",
        data: null,
        hora: null,
        lembrete_enviado_em: null,
        lembrete_data_em: null,
        assumida_em: agora(),
        updated_at: agora(),
      })
      .eq("id", visitaId)
      .not("casal_id", "is", null)
  );
}

// ---------------------------------------------------------------------------
// Prazos (o agendador chama a cada 15 minutos)
// ---------------------------------------------------------------------------

/** 48h sem casal: lembra todos. 72h: avisa os responsáveis. 5 dias sem dia marcado: lembra o casal. */
export async function cuidarDosPrazos() {
  const resultado = { lembretesCasais: 0, alertas: 0, lembretesDia: 0 };
  const pedidos = await listarVisitas({ situacoes: ["aguardando", "em_contato"] });

  for (const visita of pedidos) {
    if (visita.situacao === "aguardando") {
      if (!visita.lembrete_casais_em && visita.created_at < horasAtras(48) && (await marcarFeito(visita.id, "lembrete_casais_em"))) {
        await convidarCasais(visita, { lembrete: true });
        resultado.lembretesCasais++;
      }
      if (!visita.alerta_pastor_em && visita.created_at < horasAtras(72) && (await marcarFeito(visita.id, "alerta_pastor_em"))) {
        await avisarResponsaveis(
          TEXTOS_PEDIDOS_RESPONSAVEIS.semCasal(visita),
          `/equipe/visitas/${visita.id}`
        );
        resultado.alertas++;
      }
    } else if (
      visita.casal &&
      !visita.lembrete_data_em &&
      (visita.assumida_em ?? visita.created_at) < horasAtras(5 * 24) &&
      (await marcarFeito(visita.id, "lembrete_data_em"))
    ) {
      await avisarCada(
        membrosDoCasal(visita.casal),
        (d, link) => textoLembreteMarcarDia(visita, d.nome, link),
        visita.id
      );
      resultado.lembretesDia++;
    }
  }
  return resultado;
}

/** Marca antes de enviar: só quem marcou primeiro envia, e duas rodadas não repetem o aviso. */
async function marcarFeito(
  visitaId: string,
  coluna: "lembrete_casais_em" | "alerta_pastor_em" | "lembrete_data_em"
): Promise<boolean> {
  const marcadas = dados(
    await banco().from("visitas").update({ [coluna]: agora() }).eq("id", visitaId).is(coluna, null).select("id")
  ) as { id: string }[];
  return marcadas.length > 0;
}
