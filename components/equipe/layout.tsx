import Link from "next/link";
import type { ReactNode } from "react";
import { classeBotao, classeVoltar } from "@/components/ui/estilos";
import { diaAmigavel, horaCurta } from "@/lib/equipe/datas";
import { SITUACAO_ROTULOS, type SituacaoVisita, type VisitaCompleta } from "@/lib/equipe/tipos";

// Peças visuais repetidas nas telas da equipe.

export function Titulo({ children, voltar }: { children: ReactNode; voltar?: string }) {
  return (
    <div className="flex flex-col items-start gap-1">
      {voltar && (
        <Link href={voltar} className={classeVoltar}>
          <span aria-hidden="true" className="text-xl leading-none">‹</span> Voltar
        </Link>
      )}
      <h1 className="font-display text-3xl font-semibold text-navy">{children}</h1>
    </div>
  );
}

/** Uma parte da tela, separada das outras por uma linha. */
export function Secao({
  titulo,
  descricao,
  children,
}: {
  titulo: string;
  descricao?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 border-t-2 border-navy/10 pt-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-navy">{titulo}</h2>
        {descricao && <p className="text-base text-ink-muted">{descricao}</p>}
      </div>
      {children}
    </section>
  );
}

/** Divide um assunto em telas menores, com um botão para cada uma. */
export function Abas({ itens, atual }: { itens: { href: string; rotulo: string }[]; atual: string }) {
  return (
    <nav aria-label="Partes desta tela" className="nao-imprimir grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-2 rounded-2xl bg-cream-2 p-2">
      {itens.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.href === atual ? "page" : undefined}
          className={`flex min-h-[52px] items-center justify-center rounded-xl px-2 text-center font-semibold
            focus:outline-none focus-visible:ring-4 focus-visible:ring-gold/60 ${
              item.href === atual ? "bg-white text-navy shadow-sm" : "text-navy/70"
            }`}
        >
          {item.rotulo}
        </Link>
      ))}
    </nav>
  );
}

/** Número grande com legenda; leva à tela onde estão os detalhes. */
export function Numero({
  valor,
  rotulo,
  href,
  destaque = false,
}: {
  valor: number;
  rotulo: string;
  href: string;
  destaque?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`flex flex-col rounded-2xl border-2 p-4 focus:outline-none focus-visible:ring-4 focus-visible:ring-gold/60 ${
        destaque ? "border-gold bg-gold-soft" : "border-navy/15 bg-white"
      }`}
    >
      <span className="font-display text-4xl font-semibold text-navy">{valor}</span>
      <span className="text-base text-navy">{rotulo}</span>
    </Link>
  );
}

export function Cartao({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border-2 border-navy/20 bg-white p-4">
      {children}
    </div>
  );
}

export function Vazio({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl bg-cream-2 p-4 text-ink-muted">{children}</p>;
}

export function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  if (!children) return null;
  return (
    <div>
      <dt className="text-base text-ink-muted">{rotulo}</dt>
      <dd className="whitespace-pre-line break-words">{children}</dd>
    </div>
  );
}

const CORES_SITUACAO: Record<SituacaoVisita, string> = {
  marcada: "bg-gold-soft",
  confirmada: "bg-green-100",
  realizada: "bg-cream-2",
  remarcar: "bg-orange-100",
  cancelada: "bg-error-soft",
};

export function Situacao({ situacao }: { situacao: SituacaoVisita }) {
  return (
    <span className={`self-start rounded-lg px-3 py-1 text-base font-semibold ${CORES_SITUACAO[situacao]}`}>
      {SITUACAO_ROTULOS[situacao]}
    </span>
  );
}

export function CartaoVisita({ visita, hoje }: { visita: VisitaCompleta; hoje: string }) {
  return (
    <Cartao>
      <Situacao situacao={visita.situacao} />
      <p className="text-xl font-semibold">
        {diaAmigavel(visita.data, hoje)}, às {horaCurta(visita.hora)}
      </p>
      <p>
        <strong>{visita.pessoa.nome}</strong>
        <br />
        {visita.endereco}
      </p>
      <p className="text-base">
        Quem vai:{" "}
        {visita.equipe.length
          ? visita.equipe
              .map((e) => (e.resposta === "nao_posso" ? `${e.nome} (não pode)` : e.nome))
              .join(", ")
          : "ninguém escalado"}
      </p>
      <Link href={`/equipe/visitas/${visita.id}`} className={`${classeBotao("secundario")} nao-imprimir`}>
        Ver detalhes
      </Link>
    </Cartao>
  );
}
