import { notFound } from "next/navigation";
import { FormularioPessoa } from "@/components/equipe/FormularioPessoa";
import { Titulo } from "@/components/equipe/layout";
import { obterPessoa } from "@/lib/equipe/pessoas";
import { exigirResponsavel } from "@/lib/equipe/sessao";

export default async function PaginaEditarPessoa({
  params,
}: PageProps<"/equipe/pessoas/[id]/editar">) {
  await exigirResponsavel();
  const pessoa = await obterPessoa((await params).id);
  if (!pessoa) notFound();
  return (
    <>
      <Titulo voltar={`/equipe/pessoas/${pessoa.id}`}>Mudar ficha</Titulo>
      <FormularioPessoa pessoa={pessoa} />
    </>
  );
}
