import { notFound, redirect } from "next/navigation";
import { Titulo } from "@/components/equipe/layout";
import { MudarVisita } from "@/components/equipe/PedidoDeVisita";
import { listarCasais } from "@/lib/equipe/casais";
import { hojeNaIgreja } from "@/lib/equipe/datas";
import { exigirResponsavel } from "@/lib/equipe/sessao";
import { nomeDoCasal } from "@/lib/equipe/tipos";
import { obterVisita } from "@/lib/equipe/visitas";

export const maxDuration = 60;

export default async function PaginaEditarVisita({ params }: PageProps<"/equipe/visitas/[id]/editar">) {
  await exigirResponsavel();
  const visita = await obterVisita((await params).id);
  if (!visita) notFound();
  if (visita.situacao === "realizada" || visita.situacao === "cancelada") {
    redirect(`/equipe/visitas/${visita.id}`);
  }
  const casais = (await listarCasais()).filter((c) => c.ativo || c.id === visita.casal_id);

  return (
    <>
      <Titulo voltar={`/equipe/visitas/${visita.id}`}>Mudar visita a {visita.pessoa.nome}</Titulo>
      <MudarVisita
        hoje={hojeNaIgreja()}
        casais={casais.map((c) => ({ id: c.id, nome: nomeDoCasal(c) }))}
        visita={{
          id: visita.id,
          data: visita.data,
          hora: visita.hora,
          endereco: visita.endereco,
          observacao: visita.observacao ?? "",
          casalId: visita.casal_id ?? "",
        }}
      />
    </>
  );
}
