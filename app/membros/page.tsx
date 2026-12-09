import type { Metadata } from "next";
import { BarraTopo } from "@/components/BarraTopo";
import { Creditos } from "@/components/Creditos";
import { FormularioMembro } from "@/components/equipe/FormularioMembro";
import { PAGINAS_PUBLICAS } from "@/lib/navegacao";
import { IGREJA } from "@/lib/config/igreja";

export const metadata: Metadata = {
  title: "Cadastro de membros",
  robots: { index: false, follow: false },
};

export default function PaginaMembros() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-6 px-4 py-8 text-[1.125rem] leading-relaxed">
      <BarraTopo itens={PAGINAS_PUBLICAS} />
      <header className="flex flex-col gap-2">
        <p className="font-semibold text-gold-text">{IGREJA.nome}</p>
        <h1 className="font-display text-3xl font-semibold text-navy">Cadastro de membros</h1>
        <p>Preencha uma vez só, para a igreja ter o seu contato certo.</p>
      </header>
      <FormularioMembro />
      <Creditos />
    </main>
  );
}
