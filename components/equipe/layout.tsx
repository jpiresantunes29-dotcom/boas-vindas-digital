import Link from "next/link";
import type { ReactNode } from "react";
import { classeBotao, classeVoltar } from "@/components/ui/estilos";
import { diaAmigavel, horaCurta } from "@/lib/equipe/datas";
import { nomeDoCasal, SITUACAO_ROTULOS, type SituacaoVisita, type VisitaCompleta } from "@/lib/equipe/tipos";

// Peças visuais repetidas nas telas da equipe.

export function Titulo({ children, voltar }: { children: ReactNode; voltar?: string }) {
  return (
    <div className="flex flex-col gap-1">
      {voltar && (
        <Link href={voltar} className={classeVoltar}>
          <span aria-hidden="true" className="text-xl leading-none">‹</span> Voltar
        </Link>
      )}
      <h1 className="text-center text-3xl font-bold text-ink">{children}</h1>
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
    <section className="grade-cartoes flex flex-col gap-3 border-t border-border pt-8">
      <div className="text-center">
        <h2 className="text-2xl font-semibold text-ink">{titulo}</h2>
        {descricao && <p className="text-base text-ink-muted">{descricao}</p>}
      </div>
      {children}
    </section>
  );
}

/** Divide um assunto em telas menores, com um botão para cada uma. */
export function Abas({ itens, atual }: { itens: { href: string; rotulo: string }[]; atual: string }) {
  return (
    <nav aria-label="Partes desta tela" className="nao-imprimir grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-2 border-b border-border">
      {itens.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.href === atual ? "page" : undefined}
          className={`flex min-h-[52px] items-center justify-center border-b-4 px-2 text-center font-bold tracking-wide uppercase
            focus:outline-none focus-visible:ring-4 focus-visible:ring-accent ${
              item.href === atual ? "border-ink text-ink" : "border-transparent text-ink-muted"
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
      className={`flex flex-col items-center rounded-md border-2 p-4 text-center focus:outline-none focus-visible:ring-4 focus-visible:ring-accent ${
        destaque ? "border-ink bg-ink text-white" : "border-border bg-white text-ink"
      }`}
    >
      <span className="text-4xl font-semibold">{valor}</span>
      <span className="text-base">{rotulo}</span>
    </Link>
  );
}

export function Cartao({ children }: { children: ReactNode }) {
  return (
    <div className="cartao flex flex-col gap-3 rounded-lg border border-border bg-white p-4">
      {children}
    </div>
  );
}

export function Vazio({ children }: { children: ReactNode }) {
  return <p className="vazio rounded-md border border-border bg-white p-4 text-center text-ink">{children}</p>;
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
  aguardando: "bg-[#a34508] text-white",
  em_contato: "bg-white text-ink ring-2 ring-ink",
  marcada: "bg-accent-soft text-ink",
  confirmada: "bg-[#14603a] text-white",
  realizada: "bg-ink text-white",
  remarcar: "bg-[#a34508] text-white",
  cancelada: "bg-error text-white",
};

export function Situacao({ situacao }: { situacao: SituacaoVisita }) {
  return (
    <span className={`self-start rounded-full px-4 py-1 text-base font-semibold ${CORES_SITUACAO[situacao]}`}>
      {SITUACAO_ROTULOS[situacao]}
    </span>
  );
}

export function CartaoVisita({ visita, hoje }: { visita: VisitaCompleta; hoje: string }) {
  return (
    <Cartao>
      <Situacao situacao={visita.situacao} />
      <p className="text-xl font-semibold">
        {visita.data && visita.hora
          ? `${diaAmigavel(visita.data, hoje)}, às ${horaCurta(visita.hora)}`
          : "Dia ainda não marcado"}
      </p>
      <p>
        <strong>{visita.pessoa.nome}</strong>
        <br />
        {visita.endereco}
      </p>
      <p className="text-base">
        Quem vai:{" "}
        {visita.casal
          ? nomeDoCasal(visita.casal)
          : visita.equipe.length
            ? visita.equipe.map((e) => e.nome).join(", ")
            : "esperando um casal assumir"}
      </p>
      <Link href={`/equipe/visitas/${visita.id}`} className={`${classeBotao("secundario")} nao-imprimir mt-auto`}>
        Ver detalhes
      </Link>
    </Cartao>
  );
}
