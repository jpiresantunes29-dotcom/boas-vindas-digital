import { redirect } from "next/navigation";
import { FormularioPrimeiroAcesso } from "@/components/equipe/acesso";
import { Titulo } from "@/components/equipe/layout";
import { banco, dados } from "@/lib/equipe/banco";

export const dynamic = "force-dynamic";

export default async function PaginaPrimeiroAcesso() {
  const existentes = dados(await banco().from("equipe").select("id").limit(1)) as unknown[];
  if (existentes.length > 0) redirect("/equipe/entrar");

  return (
    <>
      <Titulo>Primeiro acesso</Titulo>
      <p>Esta tela cria o primeiro responsável. Depois dele, ela deixa de funcionar.</p>
      <FormularioPrimeiroAcesso />
    </>
  );
}
