import { redirect } from "next/navigation";
import { FormularioEntrar } from "@/components/equipe/acesso";
import { Titulo } from "@/components/equipe/layout";
import { obterUsuario } from "@/lib/equipe/sessao";

export default async function PaginaEntrar() {
  if (await obterUsuario()) redirect("/equipe");
  return (
    <>
      <Titulo>Equipe de visitas</Titulo>
      <FormularioEntrar />
      <p>Esqueceu a senha? Peça uma nova ao responsável pela equipe.</p>
    </>
  );
}
