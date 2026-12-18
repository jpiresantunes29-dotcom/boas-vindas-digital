import type { Metadata } from "next";
import { BarraTopo } from "@/components/BarraTopo";
import { Destaque } from "@/components/Destaque";
import { FormularioMembro } from "@/components/equipe/FormularioMembro";
import { PAGINAS_PUBLICAS } from "@/lib/navegacao";
import { PARTE_MEMBROS } from "@/lib/seo/partes";

export const metadata: Metadata = PARTE_MEMBROS;

export default function PaginaMembros() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-6 px-4 lg:max-w-none lg:px-10 pt-0 pb-8 text-[1.125rem] leading-relaxed">
      <BarraTopo itens={PAGINAS_PUBLICAS} />
      <div className="-mt-6">
        <Destaque titulo="Cadastro de membros">
          Preencha uma vez só, para a igreja ter o seu contato certo.
        </Destaque>
      </div>
      <FormularioMembro />
    </main>
  );
}
