import type { ReactNode } from "react";

/** Faixa escura de ponta a ponta, com o título centralizado da página. */
export function Destaque({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <header className="mx-[calc(50%-50vw)] border-b-8 border-accent bg-wood px-6 py-12 text-center text-white">
      <div className="mx-auto flex max-w-lg flex-col gap-3">
        <h1 className="text-3xl font-bold text-balance sm:text-4xl">{titulo}</h1>
        {children && <p className="text-[1.125rem] text-balance text-white">{children}</p>}
      </div>
    </header>
  );
}
