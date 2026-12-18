import type { ReactNode } from "react";

type CampoProps = {
  id: string;
  rotulo: string;
  erro?: string;
  obrigatorio?: boolean;
  dica?: string;
  children: ReactNode;
};

/**
 * Envelope de label + controle + mensagem de erro. O input filho é
 * responsável por receber `id={id}`, `aria-invalid` e `aria-describedby`
 * apontando para `${id}-erro` — mantém o componente simples, sem "mágica"
 * de contexto para conectar os dois.
 */
export function Campo({ id, rotulo, erro, obrigatorio, dica, children }: CampoProps) {
  return (
    <div className="campo flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[1.125rem] font-medium text-ink">
        {rotulo}
        {obrigatorio && (
          <span aria-hidden="true" className="text-accent-text">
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
