import { forwardRef } from "react";
import type { InputHTMLAttributes, ReactNode } from "react";

type OpcaoToggleProps = InputHTMLAttributes<HTMLInputElement> & {
  rotulo: ReactNode;
};

/**
 * Botão grande de seleção (rádio ou checkbox por baixo, para teclado e
 * leitor de tela funcionarem normalmente).
 *
 * O visual precisa deixar óbvio que é para APERTAR: cantos pouco
 * arredondados, sombra de botão, e um indicador à esquerda — caixinha
 * quadrada para "marcar vários" e bolinha para "escolher um". Marcado,
 * o botão inteiro vira azul-marinho com texto branco e o indicador
 * mostra um visto.
 *
 * Usa forwardRef explicitamente: o react-hook-form precisa do ref chegando
 * até o <input> real para ler seu valor de forma não controlada.
 */
export const OpcaoToggle = forwardRef<HTMLInputElement, OpcaoToggleProps>(function OpcaoToggle(
  { rotulo, className, type = "checkbox", ...props },
  ref
) {
  const ehRadio = type === "radio";

  return (
    <label
      className={`group flex min-h-[64px] min-w-0 cursor-pointer select-none items-center gap-2.5 rounded-lg border-2
        border-field bg-white px-3 py-2 text-left text-[1.125rem] leading-tight font-semibold text-ink
        shadow-[0_3px_0_0_var(--color-field)] transition-all
        hover:border-ink hover:shadow-[0_3px_0_0_var(--color-ink)]
        active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--color-ink)]
        has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-white
        has-[:checked]:shadow-[0_3px_0_0_var(--color-accent)]
        has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-accent ${className ?? ""}`}
    >
      <input ref={ref} type={type} {...props} className="peer sr-only" />
      <span
        aria-hidden="true"
        className={`flex size-7 shrink-0 items-center justify-center border-2 border-ink bg-white text-ink
          ${ehRadio ? "rounded-full" : "rounded-md"}
          [&_svg]:opacity-0 group-has-[:checked]:border-white group-has-[:checked]:[&_svg]:opacity-100`}
      >
        <svg viewBox="0 0 24 24" className="size-5 transition-opacity" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </span>
      <span className="min-w-0 flex-1 break-words">{rotulo}</span>
    </label>
  );
});
