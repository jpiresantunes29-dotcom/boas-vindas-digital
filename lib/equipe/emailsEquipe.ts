import "server-only";
import { banco, dados, emBlocos } from "@/lib/equipe/banco";
import type { MembroEquipe } from "@/lib/equipe/tipos";
import { emailValido } from "@/lib/notificacao/enviarEmail";

// ---------------------------------------------------------------------------
// E-mail de quem é da equipe: vem da ficha ligada ao acesso (o "Meu perfil")
// ---------------------------------------------------------------------------

type Ligado = Pick<MembroEquipe, "id" | "pessoa_id">;

/** id da equipe → e-mail. Quem ainda não tem e-mail na ficha fica de fora. */
export async function emailsDaEquipe(ids?: string[]): Promise<Map<string, string>> {
  let consulta = banco().from("equipe").select("id, pessoa_id").not("pessoa_id", "is", null);
  if (ids) {
    if (ids.length === 0) return new Map();
    consulta = consulta.in("id", ids);
  }
  const ligados = dados(await consulta) as Ligado[];
  const fichas = await emBlocos(
    [...new Set(ligados.map((l) => l.pessoa_id!))],
    async (bloco) =>
      dados(await banco().from("pessoas").select("id, email").in("id", bloco)) as { id: string; email: string | null }[]
  );
  const porFicha = new Map(fichas.map((f) => [f.id, f.email?.trim().toLowerCase()]));
  const resultado = new Map<string, string>();
  for (const l of ligados) {
    const email = porFicha.get(l.pessoa_id!);
    if (emailValido(email)) resultado.set(l.id, email);
  }
  return resultado;
}

/** E-mails de quem tem um papel (ativos), sem repetir. */
export async function emailsDosResponsaveis({ comCriador = false } = {}): Promise<string[]> {
  const equipe = dados(
    await banco().from("equipe").select("id, papel, ativo, criador")
  ) as Pick<MembroEquipe, "id" | "papel" | "ativo" | "criador">[];
  const ids = equipe.filter((m) => m.ativo && m.papel === "responsavel" && (comCriador || !m.criador)).map((m) => m.id);
  return [...new Set((await emailsDaEquipe(ids)).values())];
}

/** E-mail do criador do sistema (quem cuida da parte técnica). */
export async function emailDoCriador(): Promise<string | null> {
  const criadores = dados(
    await banco().from("equipe").select("id").eq("criador", true).eq("ativo", true)
  ) as { id: string }[];
  const emails = await emailsDaEquipe(criadores.map((c) => c.id));
  return emails.values().next().value ?? null;
}
