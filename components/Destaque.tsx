import type { ReactNode } from "react";

/** Faixa escura de ponta a ponta, com o título centralizado da página. */
export function Destaque({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <header className="mx-[calc(50%-50vw)] bg-ink px-6 py-14 text-center text-white">
      <div className="mx-auto flex max-w-lg flex-col gap-3">
        <h1 className="text-3xl font-semibold text-balance sm:text-4xl">{titulo}</h1>
        {children && <p className="text-[1.125rem] text-balance text-white">{children}</p>}
      </div>
    </header>
  );
}
