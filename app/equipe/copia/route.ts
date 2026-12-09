import { banco, dados, registrar } from "@/lib/equipe/banco";
import { hojeNaIgreja } from "@/lib/equipe/datas";
import { exigirResponsavel } from "@/lib/equipe/sessao";

export const maxDuration = 60;

const PAGINA = 1000;

/** Tabela, colunas e a ordem estável para paginar. Senhas e sessões ficam de fora. */
const TABELAS = [
  ["visitantes", "*", ["id"]],
  ["pessoas", "*", ["id"]],
  ["equipe", "id, nome, celular, papel, ativo", ["id"]],
  ["visitas", "*", ["id"]],
  ["visita_responsaveis", "*", ["visita_id", "equipe_id"]],
  ["relatos", "*", ["id"]],
  ["pedidos_mudanca", "*", ["id"]],
  ["mensagens", "*", ["id"]],
  ["configuracoes", "*", ["chave"]],
] as const;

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

export async function GET() {
  const usuario = await exigirResponsavel();

  const copia: Record<string, unknown[]> = {};
  for (const [tabela, colunas, ordem] of TABELAS) {
    copia[tabela] = await lerTabela(tabela, colunas, ordem);
  }
  await registrar(usuario.id, "cópia dos dados baixada");

  return new Response(JSON.stringify(copia, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="copia-igreja-${hojeNaIgreja()}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
