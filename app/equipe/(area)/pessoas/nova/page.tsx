import { FormularioPessoa } from "@/components/equipe/FormularioPessoa";
import { Titulo } from "@/components/equipe/layout";
import { exigirResponsavel } from "@/lib/equipe/sessao";

export default async function PaginaNovaPessoa() {
  await exigirResponsavel();
  return (
    <>
      <Titulo voltar="/equipe/pessoas">Nova ficha</Titulo>
      <FormularioPessoa />
    </>
  );
}
