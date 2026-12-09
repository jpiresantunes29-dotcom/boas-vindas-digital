import Link from "next/link";
import type { ReactNode } from "react";
import type { Pessoa } from "@/lib/equipe/tipos";
import { formatarCelular } from "@/lib/notificacao/fichaVisitante";

// ---------------------------------------------------------------------------
// Peças da ficha: iniciais, etiquetas e o cartão da lista
// ---------------------------------------------------------------------------

function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter((p) => p.length > 2 || /^[A-ZÀ-Ú]/.test(p));
  const primeira = partes[0]?.[0] ?? "?";
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : "";
  return (primeira + ultima).toUpperCase();
}

/**
 * Foto de perfil redonda. Sem foto, mostra as iniciais: azul para membro,
 * dourado para visitante.
 */
export function Iniciais({
  pessoa,
  foto,
  grande = false,
  pequena = false,
}: {
  pessoa: Pick<Pessoa, "nome" | "tipo">;
  foto?: string | null;
  grande?: boolean;
  pequena?: boolean;
}) {
  const tamanho = grande ? "size-24 text-3xl" : pequena ? "size-10 text-base" : "size-12 text-lg";
  if (foto) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- foto protegida por login, servida pelo próprio site
      <img src={foto} alt="" className={`${tamanho} shrink-0 rounded-full object-cover ring-2 ring-navy/10`} />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full font-display font-semibold ${tamanho} ${
        pessoa.tipo === "membro" ? "bg-navy text-white" : "bg-gold-soft text-navy ring-2 ring-gold/40"
      }`}
    >
      {iniciais(pessoa.nome)}
    </span>
  );
}

export function Etiqueta({ children, destaque = false }: { children: ReactNode; destaque?: boolean }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-0.5 text-sm font-semibold ${
        destaque ? "bg-gold-soft text-gold-text" : "bg-cream-2 text-navy"
      }`}
    >
      {children}
    </span>
  );
}

export function EtiquetasDaPessoa({ pessoa }: { pessoa: Pessoa }) {
  return (
    <span className="flex flex-wrap gap-2">
      <Etiqueta>{pessoa.tipo === "membro" ? "Membro" : "Visitante"}</Etiqueta>
      {pessoa.pediu_visita_em && <Etiqueta destaque>Pediu visita</Etiqueta>}
    </span>
  );
}

/** Uma pessoa na lista: iniciais, nome, celular e bairro, e a seta para abrir. */
export function CartaoPessoa({ pessoa, foto }: { pessoa: Pessoa; foto?: string | null }) {
  const detalhe = [pessoa.celular && formatarCelular(pessoa.celular), pessoa.bairro].filter(Boolean).join(" · ");
  return (
    <Link
      href={`/equipe/pessoas/${pessoa.id}`}
      className="flex items-center gap-4 rounded-2xl border-2 border-navy/10 bg-white p-4 shadow-sm transition-colors
        hover:border-navy/30 focus:outline-none focus-visible:ring-4 focus-visible:ring-gold/60"
    >
      <Iniciais pessoa={pessoa} foto={foto} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-semibold break-words text-navy">{pessoa.nome}</span>
        {detalhe && <span className="text-base text-ink-muted">{detalhe}</span>}
        <EtiquetasDaPessoa pessoa={pessoa} />
      </span>
      <span aria-hidden="true" className="text-3xl leading-none text-navy/40">
        ›
      </span>
    </Link>
  );
}

/** Bloco da ficha com título pequeno, para separar contato, endereço e igreja. */
export function BlocoFicha({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl border-2 border-navy/10 bg-white p-4">
      <h2 className="text-sm font-semibold tracking-wide text-ink-muted uppercase">{titulo}</h2>
      {children}
    </section>
  );
}
