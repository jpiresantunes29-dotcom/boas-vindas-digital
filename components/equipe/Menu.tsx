"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Papel } from "@/lib/equipe/tipos";

export function Menu({ papel }: { papel: Papel }) {
  const caminho = usePathname();
  const itens = [
    { href: "/equipe", rotulo: papel === "responsavel" ? "Início" : "Minhas visitas" },
    { href: "/equipe/agenda", rotulo: "Agenda" },
    { href: "/equipe/pessoas", rotulo: "Pessoas" },
    ...(papel === "responsavel"
      ? [
          { href: "/equipe/aniversarios", rotulo: "Aniversários" },
          { href: "/equipe/voluntarios", rotulo: "Equipe" },
        ]
      : []),
  ];

  return (
    <nav aria-label="Menu" className="nao-imprimir grid grid-cols-2 gap-3 sm:grid-cols-3">
      {itens.map((item, indice) => {
        const atual =
          item.href === "/equipe" ? caminho === item.href : caminho.startsWith(item.href);
        const sozinho = itens.length % 2 === 1 && indice === itens.length - 1;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={atual ? "page" : undefined}
            className={`${sozinho ? "col-span-2 sm:col-span-1" : ""} flex min-h-[56px] items-center justify-center rounded-xl border-2 px-2 text-center font-semibold
              focus:outline-none focus-visible:ring-4 focus-visible:ring-gold/60 ${
                atual ? "border-navy bg-navy text-white" : "border-navy/40 bg-white text-navy"
              }`}
          >
            {item.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
