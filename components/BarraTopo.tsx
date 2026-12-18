"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { sair } from "@/app/actions/equipe/acesso";
import { IGREJA } from "@/lib/config/igreja";
import type { ItemMenu } from "@/lib/navegacao";
import { BolinhaPendente } from "@/components/ui/BolinhaPendente";

/** Quem entrou na área da equipe: aparece no botão do canto direito. */
export type Conta = { nome: string; avatar: ReactNode; itens: ItemMenu[] };

/**
 * Topo de todas as telas: logo da igreja e as páginas. No computador elas ficam
 * na barra; no celular, no menu (☰). Com `conta`, o canto direito do computador
 * mostra a pessoa, com o perfil, os sistemas e o botão de sair.
 */
export function BarraTopo({
  itens,
  inicio = "/",
  conta,
}: {
  itens: ItemMenu[];
  inicio?: string;
  conta?: Conta;
}) {
  const [aberto, setAberto] = useState<"menu" | "conta" | null>(null);
  const caminho = usePathname();
  const idMenu = useId();
  const idConta = useId();
  const botao = useRef<HTMLButtonElement>(null);
  const botaoConta = useRef<HTMLButtonElement>(null);
  const todos = [...itens, ...(conta?.itens ?? [])];

  // ---------------------------------------------------------------------------
  // Fechar: escolhendo uma página, com Esc ou tocando fora
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        (aberto === "conta" ? botaoConta : botao).current?.focus();
        setAberto(null);
      }
    };
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [aberto]);

  // A página atual é o item mais específico que bate com o endereço,
  // contando também as abas de cada item (`inclui`).
  const bate = (href: string) => caminho === href || (href !== "/" && caminho.startsWith(`${href}/`));
  const ativo = todos
    .flatMap((i) => [i.href, ...(i.inclui ?? [])].filter(bate).map((h) => ({ item: i.href, tamanho: h.length })))
    .sort((a, b) => b.tamanho - a.tamanho)[0]?.item;
  const atual = (href: string) => href === ativo;
  const fechar = () => setAberto(null);

  return (
    <div className="nao-imprimir relative left-1/2 w-screen -translate-x-1/2 border-b border-border bg-white">
      <div className="relative mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 lg:max-w-none lg:px-10">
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
        {conta && (
          <button
            ref={botaoConta}
            type="button"
            aria-expanded={aberto === "conta"}
            aria-controls={idConta}
            onClick={() => setAberto((v) => (v === "conta" ? null : "conta"))}
            className={`hidden min-h-[56px] items-center gap-2.5 rounded-full border-2 py-1 pr-4 pl-1 xl:flex
              focus:outline-none focus-visible:ring-4 focus-visible:ring-accent ${
                aberto === "conta" || conta.itens.some((i) => atual(i.href))
                  ? "border-ink bg-white text-ink"
                  : "border-border bg-white text-ink hover:border-ink"
              }`}
          >
            {conta.avatar}
            <span className="text-base font-bold">{conta.nome}</span>
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              className={`size-4 text-ink-muted transition-transform duration-200 ${aberto === "conta" ? "rotate-180" : ""}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 7.5l5 5 5-5" />
            </svg>
          </button>
        )}
        <button
          ref={botao}
          type="button"
          aria-expanded={aberto === "menu"}
          aria-controls={idMenu}
          onClick={() => setAberto((v) => (v === "menu" ? null : "menu"))}
          className="relative flex min-h-[56px] min-w-[56px] flex-col items-center justify-center gap-1 rounded-full border-2 border-ink bg-white px-3 text-ink xl:hidden
            focus:outline-none focus-visible:ring-4 focus-visible:ring-accent"
        >
          {aberto !== "menu" && todos.some((i) => i.pendente) && (
            <span className="absolute -top-1 -right-1">
              <BolinhaPendente rotulo="Tem algo para completar no Meu perfil" />
            </span>
          )}
          <span aria-hidden="true" className="text-2xl leading-none">
            {aberto === "menu" ? "✕" : "☰"}
          </span>
          <span className="text-xs font-bold tracking-wide uppercase">{aberto === "menu" ? "Fechar" : "Menu"}</span>
        </button>
      </div>

      {aberto && (
        <div className="mx-auto max-w-7xl px-4 lg:max-w-none lg:px-10">
          <button
            type="button"
            aria-label="Fechar o menu"
            tabIndex={-1}
            onClick={fechar}
            className="fixed inset-0 z-10 cursor-default bg-transparent"
          />
          <nav
            id={aberto === "conta" ? idConta : idMenu}
            aria-label={aberto === "conta" ? "Sua conta" : "Páginas"}
            className="absolute right-4 left-4 z-20 flex flex-col gap-2 rounded-md border border-border bg-white p-3 shadow-lg sm:left-auto sm:w-80 lg:right-10"
          >
            {(aberto === "conta" ? (conta?.itens ?? []) : todos).map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={atual(item.href) ? "page" : undefined}
                onClick={fechar}
                className={`flex min-h-[56px] flex-col justify-center rounded-md px-4 py-2
                  focus:outline-none focus-visible:ring-4 focus-visible:ring-accent ${
                    atual(item.href) ? "bg-ink text-white" : "text-ink hover:bg-accent-soft"
                  }`}
              >
                <span className="flex items-center gap-2 text-base font-bold tracking-wide uppercase">
                  {item.rotulo}
                  {item.pendente && <BolinhaPendente rotulo="Cadastro pendente" />}
                </span>
                {item.detalhe && (
                  <span className={`text-sm ${atual(item.href) ? "text-white" : "text-ink-muted"}`}>{item.detalhe}</span>
                )}
              </Link>
            ))}
            {conta && (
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
