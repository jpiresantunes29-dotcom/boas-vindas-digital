import type { ReactNode } from "react";
import { BolinhaPendente } from "@/components/ui/BolinhaPendente";

type CampoProps = {
  id: string;
  rotulo: string;
  erro?: string;
  obrigatorio?: boolean;
  dica?: string;
  /** Mostra a bolinha vermelha: este dado ainda falta no cadastro. */
  pendente?: boolean;
  children: ReactNode;
};

/**
 * Envelope de label + controle + mensagem de erro. O input filho é
 * responsável por receber `id={id}`, `aria-invalid` e `aria-describedby`
 * apontando para `${id}-erro` — mantém o componente simples, sem "mágica"
 * de contexto para conectar os dois.
 */
export function Campo({ id, rotulo, erro, obrigatorio, dica, pendente, children }: CampoProps) {
  return (
    <div className="campo flex flex-col gap-1.5">
      <label htmlFor={id} className="flex items-center gap-2 text-[1.125rem] font-medium text-ink">
        {pendente && <BolinhaPendente />}
        <span>{rotulo}</span>
        {obrigatorio && (
          <span aria-hidden="true" className="-ml-1.5 text-accent-text">
            {" "}
            *
          </span>
        )}
      </label>
      {dica && (
        <p id={`${id}-dica`} className="-mt-1 text-base text-ink-muted">
          {dica}
        </p>
      )}
      {children}
      {erro && (
        <p id={`${id}-erro`} role="alert" className="flex items-start gap-1.5 text-base text-error">
          <span aria-hidden="true">⚠</span>
          <span>{erro}</span>
        </p>
      )}
    </div>
  );
}
