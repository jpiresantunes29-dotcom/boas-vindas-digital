import { notFound, redirect } from "next/navigation";
import { Titulo } from "@/components/equipe/layout";
import { MarcarVisita } from "@/components/equipe/MarcarVisita";
import { exigirResponsavel } from "@/lib/equipe/sessao";
import { dadosParaMarcar } from "@/lib/equipe/telaMarcar";
import { obterVisita } from "@/lib/equipe/visitas";

export const maxDuration = 60;

export default async function PaginaEditarVisita({
  params,
}: PageProps<"/equipe/visitas/[id]/editar">) {
  await exigirResponsavel();
  const visita = await obterVisita((await params).id);
  if (!visita) notFound();
  if (visita.situacao === "realizada" || visita.situacao === "cancelada") {
    redirect(`/equipe/visitas/${visita.id}`);
  }

  return (
    <>
      <Titulo voltar={`/equipe/visitas/${visita.id}`}>Mudar visita a {visita.pessoa.nome}</Titulo>
      <MarcarVisita
        {...await dadosParaMarcar(visita.pessoa)}
        pessoaInicial={visita.pessoa_id}
        visita={{
          id: visita.id,
          data: visita.data,
          hora: visita.hora,
          endereco: visita.endereco,
          observacao: visita.observacao ?? "",
          equipe: visita.equipe.map((e) => e.equipe_id),
        }}
      />
    </>
  );
}
