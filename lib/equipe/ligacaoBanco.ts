import "server-only";
import { banco, dados, idValido } from "@/lib/equipe/banco";
import { acharFicha, mesmaPessoa } from "@/lib/equipe/ligacao";
import type { MembroEquipe, Pessoa } from "@/lib/equipe/tipos";

type Ligavel = Pick<MembroEquipe, "id" | "nome" | "celular" | "pessoa_id">;

async function fichasJaLigadas(): Promise<Set<string>> {
  const linhas = dados(
    await banco().from("equipe").select("pessoa_id").not("pessoa_id", "is", null)
  ) as { pessoa_id: string }[];
  return new Set(linhas.map((l) => l.pessoa_id));
}

/** Depois de criar ou reativar alguém da equipe: liga à ficha com o mesmo celular e nome. */
export async function ligarFichaPorCelular(equipeId: string): Promise<void> {
  const membro = dados(
    await banco().from("equipe").select("id, nome, celular, pessoa_id").eq("id", equipeId).maybeSingle()
  ) as Ligavel | null;
  if (!membro || membro.pessoa_id) return;
  const candidatas = dados(
    await banco().from("pessoas").select("id, nome, celular, tipo").eq("celular", membro.celular)
  ) as Pick<Pessoa, "id" | "nome" | "celular" | "tipo">[];
  const ficha = acharFicha(membro, candidatas, await fichasJaLigadas());
  if (ficha) {
    dados(await banco().from("equipe").update({ pessoa_id: ficha.id }).eq("id", membro.id).is("pessoa_id", null));
  }
}

/** Depois de um cadastro de membro: se a pessoa já é da equipe, liga a ficha ao acesso. */
export async function ligarEquipeAFicha(pessoaId: string): Promise<void> {
  if (!idValido(pessoaId)) return;
  const ficha = dados(
    await banco().from("pessoas").select("id, nome, celular").eq("id", pessoaId).maybeSingle()
  ) as Pick<Pessoa, "id" | "nome" | "celular"> | null;
  if (!ficha?.celular) return;
  const daEquipe = dados(
    await banco().from("equipe").select("id, nome, celular, pessoa_id").eq("celular", ficha.celular)
  ) as Ligavel[];
  if (daEquipe.some((m) => m.pessoa_id === ficha.id)) return;
  const alvo = daEquipe.filter((m) => !m.pessoa_id && mesmaPessoa(m, ficha));
  if (alvo.length !== 1) return;
  dados(await banco().from("equipe").update({ pessoa_id: ficha.id }).eq("id", alvo[0].id).is("pessoa_id", null));
}

/** Quem da equipe está ligado a esta ficha (ou ninguém). */
export async function equipeDaFicha(pessoaId: string): Promise<MembroEquipe | null> {
  if (!idValido(pessoaId)) return null;
  return dados(
    await banco()
      .from("equipe")
      .select("id, nome, celular, papel, ativo, criador, cargo, foto_em, pessoa_id, precisa_ficha")
      .eq("pessoa_id", pessoaId)
      .maybeSingle()
  ) as MembroEquipe | null;
}
