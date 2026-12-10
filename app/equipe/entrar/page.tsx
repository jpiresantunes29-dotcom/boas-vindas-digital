import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FormularioEntrar } from "@/components/equipe/acesso";
import { BarraTopo } from "@/components/BarraTopo";
import { Destaque } from "@/components/Destaque";
import { PAGINAS_PUBLICAS } from "@/lib/navegacao";
import { obterUsuario } from "@/lib/equipe/sessao";

export const metadata: Metadata = { title: "Entrar na equipe" };

export default async function PaginaEntrar() {
  if (await obterUsuario()) redirect("/equipe");
  return (
    <>
      <BarraTopo itens={PAGINAS_PUBLICAS} />
      <Destaque titulo="Equipe de visitas" />
      <FormularioEntrar />
      <p>Esqueceu a senha? Peça uma nova ao responsável pela equipe.</p>
    </>
  );
}
