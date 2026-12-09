import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FormularioPrimeiroAcesso } from "@/components/equipe/acesso";
import { BarraTopo } from "@/components/BarraTopo";
import { Titulo } from "@/components/equipe/layout";
import { PAGINAS_PUBLICAS } from "@/lib/navegacao";
import { banco, dados } from "@/lib/equipe/banco";

export const metadata: Metadata = { title: "Primeiro acesso" };

export const dynamic = "force-dynamic";

export default async function PaginaPrimeiroAcesso() {
  const existentes = dados(await banco().from("equipe").select("id").limit(1)) as unknown[];
  if (existentes.length > 0) redirect("/equipe/entrar");

  return (
    <>
      <BarraTopo itens={PAGINAS_PUBLICAS} />
      <Titulo>Primeiro acesso</Titulo>
      <p>Esta tela cria o primeiro responsável. Depois dele, ela deixa de funcionar.</p>
      <FormularioPrimeiroAcesso />
    </>
  );
}
