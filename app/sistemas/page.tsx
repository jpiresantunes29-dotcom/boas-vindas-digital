import type { Metadata } from "next";
import Link from "next/link";
import { BarraTopo } from "@/components/BarraTopo";
import { PAGINAS_PUBLICAS } from "@/lib/navegacao";
import { IGREJA } from "@/lib/config/igreja";

export const metadata: Metadata = {
  title: `Nossos sistemas | ${IGREJA.nomeCurto}`,
  description: `Os sistemas digitais da ${IGREJA.nome}: cadastro de visitantes, cadastro de membros e área da equipe.`,
  alternates: { canonical: "/sistemas" },
};

const SISTEMAS = [
  {
    numero: "01",
    para: "Para quem nos visita",
    titulo: "Cadastro de visitante",
    texto: "Leva menos de dois minutos. A igreja recebe o seu contato e entra em conversa.",
    href: "/",
  },
  {
    numero: "02",
    para: "Para quem é da casa",
    titulo: "Cadastro de membro",
    texto: "Preencha uma vez só, para a igreja ter o seu contato certo.",
    href: "/membros",
  },
  {
    numero: "03",
    para: "Para quem serve",
    titulo: "Área da equipe",
    texto: "Marque visitas, veja a agenda e acompanhe cada pessoa com cuidado.",
    href: "/equipe/entrar",
  },
];

/** Índice tipográfico: sem cartões nem ícones, só texto, linhas finas e espaço. */
export default function PaginaSistemas() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-4 pt-0 pb-16 text-[1.125rem] leading-relaxed">
      <BarraTopo itens={PAGINAS_PUBLICAS} />

      <header className="max-w-2xl pt-12 pb-10 sm:pt-20 sm:pb-14">
        <p className="text-base font-semibold tracking-[0.18em] text-accent-text uppercase">{IGREJA.nome}</p>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight text-ink text-balance sm:text-6xl">
          Nossos sistemas
        </h1>
        <p className="mt-5 max-w-xl text-xl text-ink-muted text-pretty">
          Três jeitos de estar perto da igreja. Escolha o que você precisa.
        </p>
      </header>

      <ol className="border-t-2 border-ink">
        {SISTEMAS.map((s) => (
          <li key={s.href} className="border-b border-border">
            <Link
              href={s.href}
              className="group grid gap-x-8 gap-y-2 px-1 py-8 transition-colors hover:bg-accent-soft/50 focus:outline-none focus-visible:ring-4 focus-visible:ring-accent sm:grid-cols-[5rem_1fr_auto] sm:items-center sm:px-4 sm:py-10"
            >
              <span className="text-3xl font-semibold text-accent sm:text-4xl" aria-hidden="true">
                {s.numero}
              </span>
              <span className="flex flex-col gap-1">
                <span className="text-sm font-semibold tracking-[0.14em] text-ink-muted uppercase">{s.para}</span>
                <span className="text-2xl font-semibold text-ink sm:text-3xl">{s.titulo}</span>
                <span className="mt-1 max-w-xl text-ink-muted">{s.texto}</span>
              </span>
              <span className="mt-3 flex items-center gap-3 text-base font-bold tracking-wide text-ink uppercase sm:mt-0">
                Abrir
                <svg viewBox="0 0 24 24" className="h-5 w-5 transition-transform group-hover:translate-x-1.5" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                  <path d="M3 12h17m-6-6 6 6-6 6" />
                </svg>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </main>
  );
}
