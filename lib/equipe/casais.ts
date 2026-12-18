import "server-only";
import { banco, dados } from "@/lib/equipe/banco";
import type { Casal, MembroEquipe } from "@/lib/equipe/tipos";

type LinhaCasal = { id: string; ele_id: string; ela_id: string; ativo: boolean; created_at: string };

// ---------------------------------------------------------------------------
// Leitura
// ---------------------------------------------------------------------------

export function montarCasais(linhas: LinhaCasal[], equipe: MembroEquipe[]): Casal[] {
  const porId = new Map(equipe.map((m) => [m.id, m]));
  return linhas
    .filter((l) => porId.has(l.ele_id) && porId.has(l.ela_id))
    .map((l) => ({
      id: l.id,
      ativo: l.ativo,
      created_at: l.created_at,
      ele: porId.get(l.ele_id)!,
      ela: porId.get(l.ela_id)!,
    }))
    .sort((a, b) => a.ele.nome.localeCompare(b.ele.nome, "pt-BR"));
}

export async function listarCasais(equipe?: MembroEquipe[]): Promise<Casal[]> {
  const [linhas, membros] = await Promise.all([
    banco().from("casais").select("id, ele_id, ela_id, ativo, created_at"),
    equipe ??
      (dados(
        await banco().from("equipe").select("id, nome, celular, papel, ativo, criador, cargo, foto_em, pessoa_id, precisa_ficha")
      ) as MembroEquipe[]),
  ]);
  return montarCasais(dados(linhas) as LinhaCasal[], membros);
}

/** Casal em que a pessoa da equipe está (ou nulo). */
export function casalDe(casais: Casal[], equipeId: string): Casal | null {
  return casais.find((c) => c.ele.id === equipeId || c.ela.id === equipeId) ?? null;
}

/** Os dois do casal, para avisar cada um no próprio WhatsApp. */
export function membrosDoCasal(casal: Casal) {
  return [casal.ele, casal.ela];
}

/** Quem recebe os pedidos novos: os dois de cada casal ativo, com o acesso ativo. */
export function visitadoresConvidados(casais: Casal[], exceto?: string | null) {
  return casais
    .filter((c) => c.ativo && c.id !== exceto)
    .flatMap(membrosDoCasal)
    .filter((m) => m.ativo && m.celular);
}
