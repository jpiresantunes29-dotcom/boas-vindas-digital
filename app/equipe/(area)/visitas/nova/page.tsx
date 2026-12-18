import type { Metadata } from "next";
import { Titulo } from "@/components/equipe/layout";
import { NovoPedido } from "@/components/equipe/PedidoDeVisita";
import { ehMenor, hojeNaIgreja } from "@/lib/equipe/datas";
import { listarPessoas } from "@/lib/equipe/pessoas";
import { exigirResponsavel } from "@/lib/equipe/sessao";
import { enderecoDaPessoa } from "@/lib/equipe/tipos";

export const metadata: Metadata = { title: "Pedir visita" };

export const maxDuration = 60;

export default async function PaginaNovoPedido({ searchParams }: PageProps<"/equipe/visitas/nova">) {
  await exigirResponsavel();
  const { pessoa } = await searchParams;
  const hoje = hojeNaIgreja();
  const pessoas = (await listarPessoas()).map((p) => ({
    id: p.id,
    nome: p.nome,
    endereco: enderecoDaPessoa(p),
    pediu: Boolean(p.pediu_visita_em),
    menor: ehMenor(p.data_nascimento, hoje),
  }));

  return (
    <>
      <Titulo voltar="/equipe">Pedir visita</Titulo>
      <NovoPedido pessoas={pessoas} pessoaInicial={typeof pessoa === "string" ? pessoa : undefined} />
    </>
  );
}
