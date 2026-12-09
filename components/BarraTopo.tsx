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
    <div className="nao-imprimir relative">
      <div className="flex items-center justify-between gap-3">
        <Link
          href={inicio}
          className="rounded-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-gold/60"
        >
          <Image
            src="/logo-alianca-crista.png"
            alt={`${IGREJA.nomeCurto} — página inicial`}
            width={220}
            height={70}
            priority
            className="h-auto w-[150px]"
          />
        </Link>
        <button
          ref={botao}
          type="button"
          aria-expanded={aberto}
          aria-controls={idMenu}
          onClick={() => setAberto((v) => !v)}
          className="flex min-h-[56px] min-w-[56px] flex-col items-center justify-center gap-1 rounded-xl border-2 border-navy/40 bg-white px-3 text-navy
            focus:outline-none focus-visible:ring-4 focus-visible:ring-gold/60"
        >
          <span aria-hidden="true" className="text-2xl leading-none">
            {aberto ? "✕" : "☰"}
          </span>
          <span className="text-sm font-semibold">{aberto ? "Fechar" : "Menu"}</span>
        </button>
      </div>

      {aberto && (
        <>
          <button
            type="button"
            aria-label="Fechar o menu"
            tabIndex={-1}
            onClick={() => setAberto(false)}
            className="fixed inset-0 z-10 cursor-default bg-navy/20"
          />
          <nav
            id={idMenu}
            aria-label="Páginas"
            className="absolute right-0 left-0 z-20 mt-2 flex flex-col gap-2 rounded-2xl border-2 border-navy/20 bg-white p-3 shadow-lg"
          >
            {itens.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={atual(item.href) ? "page" : undefined}
                onClick={() => setAberto(false)}
                className={`flex min-h-[56px] items-center rounded-xl px-4 text-[1.125rem] font-semibold
                  focus:outline-none focus-visible:ring-4 focus-visible:ring-gold/60 ${
                    atual(item.href) ? "bg-navy text-white" : "text-navy hover:bg-cream-2"
                  }`}
              >
                {item.rotulo}
              </Link>
            ))}
            {comSair && (
              <form action={sair} className="flex flex-col border-t-2 border-navy/10 pt-2">
                <button
                  type="submit"
                  className="flex min-h-[56px] items-center rounded-xl px-4 text-left text-[1.125rem] font-semibold text-error hover:bg-error-soft
                    focus:outline-none focus-visible:ring-4 focus-visible:ring-gold/60"
                >
                  Sair
                </button>
              </form>
            )}
          </nav>
        </>
      )}
    </div>
  );
}
