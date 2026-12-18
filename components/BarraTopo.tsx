"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { sair } from "@/app/actions/equipe/acesso";
import { IGREJA } from "@/lib/config/igreja";
import type { ItemMenu } from "@/lib/navegacao";

/**
 * Topo de todas as telas: logo da igreja e o menu (☰) com as páginas, para
 * quem se perdeu achar o caminho. `comSair` mostra o botão de sair da equipe.
 */
export function BarraTopo({
  itens,
  inicio = "/",
  comSair = false,
}: {
  itens: ItemMenu[];
  inicio?: string;
  comSair?: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  const caminho = usePathname();
  const idMenu = useId();
  const botao = useRef<HTMLButtonElement>(null);

  // ---------------------------------------------------------------------------
  // Fechar: escolhendo uma página, com Esc ou tocando fora
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAberto(false);
        botao.current?.focus();
      }
    };
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [aberto]);

  // A página atual é o item mais específico que bate com o endereço.
  const ativo = itens
    .filter((i) => caminho === i.href || (i.href !== "/" && caminho.startsWith(`${i.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const atual = (href: string) => href === ativo;

  return (
    <div className="nao-imprimir relative left-1/2 w-screen -translate-x-1/2 border-b border-border bg-white">
      <div className="relative mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 lg:max-w-[min(94vw,110rem)] lg:px-8">
        <Link
          href={inicio}
          className="shrink-0 rounded-md focus:outline-none focus-visible:ring-4 focus-visible:ring-accent"
        >
          <Image
            src="/logo-alianca-crista.png"
            alt={`${IGREJA.nomeCurto} — página inicial`}
            width={220}
            height={70}
            priority
            className="h-auto w-[150px] shrink-0 md:w-[190px]"
          />
        </Link>
        <nav
          aria-label="Páginas do site"
          className="ml-auto hidden items-center gap-0.5 xl:flex"
        >
          {itens.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={atual(item.href) ? "page" : undefined}
              className={`flex min-h-11 items-center border-b-4 px-2.5 text-sm font-bold tracking-wide uppercase whitespace-nowrap
                focus:outline-none focus-visible:ring-4 focus-visible:ring-accent ${
                  atual(item.href)
                    ? "border-accent text-ink"
                    : "border-transparent text-ink-muted hover:border-accent-soft hover:text-ink"
                }`}
            >
              {item.curto ?? item.rotulo}
            </Link>
          ))}
        </nav>
        <button
          ref={botao}
          type="button"
          aria-expanded={aberto}
          aria-controls={idMenu}
          onClick={() => setAberto((v) => !v)}
          className="flex min-h-[56px] min-w-[56px] flex-col items-center justify-center gap-1 rounded-full border-2 border-ink bg-white px-3 text-ink
            focus:outline-none focus-visible:ring-4 focus-visible:ring-accent"
        >
          <span aria-hidden="true" className="text-2xl leading-none">
            {aberto ? "✕" : "☰"}
          </span>
          <span className="text-xs font-bold tracking-wide uppercase">{aberto ? "Fechar" : "Menu"}</span>
        </button>
      </div>

      {aberto && (
        <div className="mx-auto max-w-7xl px-4 lg:max-w-[min(94vw,110rem)] lg:px-8">
          <button
            type="button"
            aria-label="Fechar o menu"
            tabIndex={-1}
            onClick={() => setAberto(false)}
            className="fixed inset-0 z-10 cursor-default bg-transparent"
          />
          <nav
            id={idMenu}
            aria-label="Páginas"
            className="absolute right-4 left-4 z-20 flex flex-col gap-2 rounded-md border border-border bg-white p-3 shadow-lg sm:left-auto sm:w-80"
          >
            {itens.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={atual(item.href) ? "page" : undefined}
                onClick={() => setAberto(false)}
                className={`flex min-h-[56px] items-center rounded-md px-4 text-base font-bold tracking-wide uppercase
                  focus:outline-none focus-visible:ring-4 focus-visible:ring-accent ${
                    atual(item.href) ? "bg-ink text-white" : "text-ink hover:bg-accent-soft"
                  }`}
              >
                {item.rotulo}
              </Link>
            ))}
            {comSair && (
              <form action={sair} className="flex flex-col border-t-2 border-border pt-2">
                <button
                  type="submit"
                  className="flex min-h-[56px] items-center rounded-md px-4 text-left text-base font-bold tracking-wide uppercase text-error hover:bg-error-soft
                    focus:outline-none focus-visible:ring-4 focus-visible:ring-accent"
                >
                  Sair
                </button>
              </form>
            )}
          </nav>
        </div>
      )}
    </div>
  );
}
