import { Titulo } from "@/components/equipe/layout";
import { MarcarVisita } from "@/components/equipe/MarcarVisita";
import { exigirResponsavel } from "@/lib/equipe/sessao";
import { dadosParaMarcar } from "@/lib/equipe/telaMarcar";

export const maxDuration = 60;

export default async function PaginaNovaVisita({ searchParams }: PageProps<"/equipe/visitas/nova">) {
  await exigirResponsavel();
  const { pessoa } = await searchParams;

  return (
    <>
      <Titulo voltar="/equipe">Marcar visita</Titulo>
      <MarcarVisita
        {...await dadosParaMarcar()}
        pessoaInicial={typeof pessoa === "string" ? pessoa : undefined}
      />
    </>
  );
}
