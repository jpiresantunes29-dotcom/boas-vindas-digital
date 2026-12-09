import "server-only";
import { ehMenor, hojeNaIgreja } from "@/lib/equipe/datas";
import { listarPessoas } from "@/lib/equipe/pessoas";
import { enderecoDaPessoa, SITUACOES_ABERTAS, type Pessoa } from "@/lib/equipe/tipos";
import { listarEquipe, listarPedidosNovos, listarVisitas } from "@/lib/equipe/visitas";

/** O que a tela de marcar (ou mudar) visita precisa receber do servidor. */
export async function dadosParaMarcar(apenasPessoa?: Pessoa) {
  const hoje = hojeNaIgreja();
  const [pessoas, pedidos, equipe, abertas] = await Promise.all([
    apenasPessoa ? [apenasPessoa] : listarPessoas(),
    listarPedidosNovos(),
    listarEquipe(),
    listarVisitas({ de: hoje, situacoes: SITUACOES_ABERTAS }),
  ]);
  const pediram = new Set(pedidos.map((p) => p.id));

  return {
    hoje,
    pessoas: pessoas.map((p) => ({
      id: p.id,
      nome: p.nome,
      endereco: enderecoDaPessoa(p),
      pediu: pediram.has(p.id) || Boolean(p.pediu_visita_em),
      menor: ehMenor(p.data_nascimento, hoje),
    })),
    equipe: equipe.filter((m) => m.ativo && !m.criador).map((m) => ({ id: m.id, nome: m.nome })),
    ocupacao: abertas.flatMap((v) =>
      v.equipe.map((e) => ({ visitaId: v.id, equipeId: e.equipe_id, data: v.data, hora: v.hora }))
    ),
  };
}
