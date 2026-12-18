import "server-only";
import { banco, dados, emBlocos, idValido } from "@/lib/equipe/banco";
import { listarCasais } from "@/lib/equipe/casais";
import type {
  Escalado,
  MembroEquipe,
  PedidoMudanca,
  Pessoa,
  Relato,
  SituacaoVisita,
  Visita,
  VisitaCompleta,
} from "@/lib/equipe/tipos";

export async function listarEquipe(): Promise<MembroEquipe[]> {
  return dados(
    await banco().from("equipe").select("id, nome, celular, papel, ativo, criador, cargo, foto_em, pessoa_id, precisa_ficha").order("nome")
  ) as MembroEquipe[];
}

// ---------------------------------------------------------------------------
// Visitas com a pessoa visitada e quem vai
// ---------------------------------------------------------------------------

async function completar(visitas: Visita[]): Promise<VisitaCompleta[]> {
  if (visitas.length === 0) return [];
  const ids = visitas.map((v) => v.id);
  const equipe = await listarEquipe();
  const [pessoas, escalas, casais] = await Promise.all([
    emBlocos(
      [...new Set(visitas.map((v) => v.pessoa_id))],
      async (bloco) => dados(await banco().from("pessoas").select("*").in("id", bloco)) as Pessoa[]
    ),
    emBlocos(
      ids,
      async (bloco) =>
        dados(
          await banco()
            .from("visita_responsaveis")
            .select("visita_id, equipe_id, resposta")
            .in("visita_id", bloco)
        ) as (Omit<Escalado, "nome" | "celular" | "foto_em"> & { visita_id: string })[]
    ),
    listarCasais(equipe),
  ]);
  const casalPorId = new Map(casais.map((c) => [c.id, c]));

  const pessoaPorId = new Map(pessoas.map((p) => [p.id, p]));
  const equipePorId = new Map(equipe.map((m) => [m.id, m]));

  return visitas.map((visita) => ({
    ...visita,
    pessoa: pessoaPorId.get(visita.pessoa_id)!,
    casal: (visita.casal_id && casalPorId.get(visita.casal_id)) || null,
    equipe: escalas
      .filter((e) => e.visita_id === visita.id)
      .map((e) => ({
        equipe_id: e.equipe_id,
        resposta: e.resposta,
        nome: equipePorId.get(e.equipe_id)?.nome ?? "Pessoa removida",
        celular: equipePorId.get(e.equipe_id)?.celular ?? "",
        foto_em: equipePorId.get(e.equipe_id)?.foto_em ?? null,
      }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
  }));
}

type Filtro = {
  de?: string;
  ate?: string;
  situacoes?: SituacaoVisita[];
  pessoaId?: string;
};

export async function listarVisitas(filtro: Filtro = {}): Promise<VisitaCompleta[]> {
  let consulta = banco().from("visitas").select("*");
  if (filtro.de) consulta = consulta.gte("data", filtro.de);
  if (filtro.ate) consulta = consulta.lte("data", filtro.ate);
  if (filtro.situacoes) consulta = consulta.in("situacao", filtro.situacoes);
  if (filtro.pessoaId) consulta = consulta.eq("pessoa_id", filtro.pessoaId);
  const visitas = dados(
    await consulta.order("data", { nullsFirst: true }).order("hora").order("created_at")
  ) as Visita[];
  return completar(visitas);
}

export async function obterVisita(id: string): Promise<VisitaCompleta | null> {
  if (!idValido(id)) return null;
  const visita = dados(
    await banco().from("visitas").select("*").eq("id", id).maybeSingle()
  ) as Visita | null;
  return visita ? (await completar([visita]))[0] : null;
}

/** Quem pediu visita e ainda não teve nenhuma marcada depois do pedido. */
export async function listarPedidosNovos(): Promise<Pessoa[]> {
  const pediram = dados(
    await banco()
      .from("pessoas")
      .select("*")
      .not("pediu_visita_em", "is", null)
      .order("pediu_visita_em")
  ) as Pessoa[];
  const visitas = await emBlocos(
    pediram.map((p) => p.id),
    async (bloco) =>
      dados(
        await banco()
          .from("visitas")
          .select("pessoa_id, created_at, situacao")
          .in("pessoa_id", bloco)
      ) as Pick<Visita, "pessoa_id" | "created_at" | "situacao">[]
  );

  return pediram.filter(
    (p) =>
      !visitas.some(
        (v) =>
          v.pessoa_id === p.id &&
          v.situacao !== "cancelada" &&
          Date.parse(v.created_at) >= Date.parse(p.pediu_visita_em!)
      )
  );
}

export async function listarRelatos(visitaIds: string[]): Promise<Relato[]> {
  if (visitaIds.length === 0) return [];
  return dados(
    await banco().from("relatos").select("*").in("visita_id", visitaIds).order("created_at")
  ) as Relato[];
}

export async function listarPedidosDeMudanca(visitaId?: string): Promise<PedidoMudanca[]> {
  let consulta = banco().from("pedidos_mudanca").select("*");
  consulta = visitaId
    ? consulta.eq("visita_id", visitaId)
    : consulta.eq("situacao", "pendente");
  return dados(await consulta.order("created_at")) as PedidoMudanca[];
}
