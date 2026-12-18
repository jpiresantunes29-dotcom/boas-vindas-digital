import "server-only";
import { banco, dados } from "@/lib/equipe/banco";

// ---------------------------------------------------------------------------
// Cópia de segurança: os dados da igreja num arquivo só (sem senhas e fotos)
// ---------------------------------------------------------------------------

const PAGINA = 1000;

/** Tabela, colunas e a ordem estável para paginar. Senhas, sessões e fotos ficam de fora. */
const TABELAS = [
  ["visitantes", "*", ["id"]],
  ["pessoas", "*", ["id"]],
  ["equipe", "id, nome, celular, papel, ativo, criador, cargo, pessoa_id, precisa_ficha", ["id"]],
  ["visitas", "*", ["id"]],
  ["visita_responsaveis", "*", ["visita_id", "equipe_id"]],
  ["relatos", "*", ["id"]],
  ["pedidos_mudanca", "*", ["id"]],
  ["mensagens", "*", ["id"]],
  ["configuracoes", "*", ["chave"]],
] as const;

/** Configurações que não precisam ir para a cópia (tokens internos). */
const CONFIGURACOES_OCULTAS = new Set(["token_fila"]);

async function lerTabela(tabela: string, colunas: string, ordem: readonly string[]) {
  const linhas: unknown[] = [];
  for (let inicio = 0; ; inicio += PAGINA) {
    let consulta = banco().from(tabela).select(colunas);
    for (const coluna of ordem) consulta = consulta.order(coluna);
    const parte = dados(await consulta.range(inicio, inicio + PAGINA - 1)) as unknown[];
    linhas.push(...parte);
    if (parte.length < PAGINA) return linhas;
  }
}

export async function montarCopia(): Promise<string> {
  const copia: Record<string, unknown[]> = {};
  for (const [tabela, colunas, ordem] of TABELAS) {
    copia[tabela] = await lerTabela(tabela, colunas, ordem);
  }
  copia.configuracoes = (copia.configuracoes as { chave: string }[]).filter(
    (c) => !CONFIGURACOES_OCULTAS.has(c.chave)
  );
  return JSON.stringify(copia, null, 2);
}
