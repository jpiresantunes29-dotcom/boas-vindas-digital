import Link from "next/link";
import type { ReactNode } from "react";
import { classeBotao } from "@/components/ui/estilos";
import { diaAmigavel, horaCurta } from "@/lib/equipe/datas";
import { SITUACAO_ROTULOS, type SituacaoVisita, type VisitaCompleta } from "@/lib/equipe/tipos";

// Peças visuais repetidas nas telas da equipe.

export function Titulo({ children, voltar }: { children: ReactNode; voltar?: string }) {
  return (
    <div className="flex flex-col items-start gap-3">
      {voltar && (
        <Link href={voltar} className={`${classeBotao("secundario")} nao-imprimir`}>
          ← Voltar
        </Link>
      )}
      <h1 className="font-display text-3xl font-semibold text-navy">{children}</h1>
    </div>
  );
}

export function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-display text-2xl font-semibold text-navy">{titulo}</h2>
      {children}
    </section>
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
