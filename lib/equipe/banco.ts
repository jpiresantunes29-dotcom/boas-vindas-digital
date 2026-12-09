import "server-only";
import { criarClienteSupabaseAdmin } from "@/lib/supabase/client";

export function banco() {
  return criarClienteSupabaseAdmin();
}

/** O Supabase devolve o erro em vez de lançar; aqui ele vira exceção. */
export function dados<T>(resposta: { data: T | null; error: { message: string } | null }): T {
  if (resposta.error) throw new Error(`Banco de dados: ${resposta.error.message}`);
  return resposta.data as T;
}

export async function registrar(equipeId: string | null, acao: string, alvoId?: string) {
  const { error } = await banco()
    .from("historico")
    .insert({ equipe_id: equipeId, acao, alvo_id: alvoId ?? null });
  if (error) console.error("Falha ao gravar histórico:", error.message);
}

const FORMATO_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Um id malformado na URL faria o banco lançar erro em vez de "não encontrado". */
export function idValido(id: string | null | undefined): id is string {
  return typeof id === "string" && FORMATO_ID.test(id);
}

/** Listas longas de ids estouram o tamanho da URL: consulta em blocos. */
export async function emBlocos<T>(ids: string[], consultar: (bloco: string[]) => Promise<T[]>) {
  const blocos: Promise<T[]>[] = [];
  for (let i = 0; i < ids.length; i += 100) blocos.push(consultar(ids.slice(i, i + 100)));
  return (await Promise.all(blocos)).flat();
}
