import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { BarraTopo } from "@/components/BarraTopo";
import { PAGINAS_PUBLICAS } from "@/lib/navegacao";
import { IGREJA } from "@/lib/config/igreja";

export const metadata: Metadata = {
  title: `Nossos sistemas | ${IGREJA.nomeCurto}`,
  description: `Os sistemas digitais da ${IGREJA.nome}: cadastro de visitantes, cadastro de membros e área da equipe.`,
  alternates: { canonical: "/sistemas" },
};

const SISTEMAS: { titulo: string; href: string; para: string; icone: ReactNode }[] = [
  {
    titulo: "Cadastro de visitante",
    href: "/",
    para: "Para quem chega pela primeira vez. Leva menos de dois minutos e a igreja recebe o seu contato.",
    icone: (
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M19 8v6M22 11h-6" />
    ),
  },
  {
    titulo: "Cadastro de membro",
    href: "/membros",
    para: "Para quem já faz parte da igreja. Preencha uma vez só, para a igreja ter o seu contato certo.",
    icone: (
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    ),
  },
  {
    titulo: "Área da equipe",
    href: "/equipe/entrar",
    para: "Para os responsáveis e visitadores. Marque visitas, veja a agenda e acompanhe as pessoas.",
    icone: (
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8" />
    ),
  },
];

/** Vitrine dos sistemas da igreja. Lista plana, sem menus aninhados, para ser fácil de usar. */
export default function PaginaSistemas() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-8 px-4 py-10 text-[1.125rem] leading-relaxed text-ink-muted sm:py-14">
      <BarraTopo itens={PAGINAS_PUBLICAS} />
      <header className="flex flex-col gap-2">
        <p className="text-base font-semibold uppercase tracking-wide text-gold-text">{IGREJA.nome}</p>
        <h1 className="font-display text-3xl font-semibold text-navy">Nossos sistemas</h1>
        <p>
          Aqui ficam os sistemas digitais da igreja. Escolha o que você precisa.
        </p>
      </header>

      <ul className="flex flex-col gap-5">
        {SISTEMAS.map((sistema) => (
          <li key={sistema.href} className="flex flex-col gap-4 rounded-2xl border border-navy/10 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-navy/5 text-navy">
                <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {sistema.icone}
                </svg>
              </span>
              <h2 className="font-display text-xl font-semibold text-navy">{sistema.titulo}</h2>
            </div>
            <p>{sistema.para}</p>
            <Link
              href={sistema.href}
              className="flex min-h-12 items-center justify-center rounded-xl bg-navy px-5 py-3 text-lg font-semibold text-white hover:bg-navy/90"
            >
              Abrir {sistema.titulo.toLowerCase()}
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
