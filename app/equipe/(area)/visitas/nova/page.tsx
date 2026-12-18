import type { Metadata } from "next";
import { Abas, Titulo } from "@/components/equipe/layout";
import { ABAS_VISITAS } from "@/lib/equipe/telas";
import { NovoPedido } from "@/components/equipe/PedidoDeVisita";
import { listarPessoas } from "@/lib/equipe/pessoas";
import { exigirResponsavel } from "@/lib/equipe/sessao";
import { enderecoDaPessoa } from "@/lib/equipe/tipos";

export const metadata: Metadata = { title: "Pedir visita" };

export const maxDuration = 60;

export default async function PaginaNovoPedido({ searchParams }: PageProps<"/equipe/visitas/nova">) {
  await exigirResponsavel();
  const { pessoa } = await searchParams;
  const pessoas = (await listarPessoas()).map((p) => ({
    id: p.id,
    nome: p.nome,
    endereco: enderecoDaPessoa(p),
    pediu: Boolean(p.pediu_visita_em),
  }));

  return (
    <>
      <Titulo>Visitas</Titulo>
      <Abas itens={ABAS_VISITAS} atual="/equipe/visitas/nova" />
      <NovoPedido pessoas={pessoas} pessoaInicial={typeof pessoa === "string" ? pessoa : undefined} />
    </>
  );
}
