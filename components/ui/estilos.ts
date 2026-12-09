export const classeInput =
  "min-h-[56px] w-full rounded-xl border-2 border-navy/30 bg-white px-4 text-[1.125rem] text-navy " +
  "placeholder:text-ink-muted focus:border-navy focus:outline-none focus:ring-4 focus:ring-gold/50 " +
  "aria-[invalid=true]:border-error";

export const classeTextarea = `${classeInput} min-h-[112px] py-3`;

const BASE_BOTAO =
  "inline-flex min-h-[56px] items-center justify-center rounded-xl px-6 py-2 text-center text-[1.125rem] font-semibold " +
  "transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-gold/60 disabled:cursor-not-allowed disabled:opacity-60";

const VARIANTES = {
  primario: "bg-gold-button text-navy hover:bg-navy hover:text-white",
  secundario: "border-2 border-navy/40 bg-white text-navy hover:bg-navy/5",
  perigo: "border-2 border-error bg-white text-error hover:bg-error-soft",
};

export type VarianteBotao = keyof typeof VARIANTES;

/** Mesmo visual para <button> e para links com cara de botão. */
export function classeBotao(variante: VarianteBotao = "primario"): string {
  return `${BASE_BOTAO} ${VARIANTES[variante]}`;
}

/** "Voltar" discreto: texto com seta, ainda com área de toque grande. */
export const classeVoltar =
  "nao-imprimir -ml-2 inline-flex min-h-[44px] items-center gap-1 self-start rounded-lg px-2 text-base font-semibold text-navy/70 " +
  "hover:text-navy focus:outline-none focus-visible:ring-4 focus-visible:ring-gold/60";

/** Caixa que separa uma parte do formulário das outras. */
export const classePainel =
  "flex flex-col gap-5 rounded-2xl border-2 border-navy/10 bg-white/70 p-5 shadow-sm";

/** Colunas conforme couberem: com a letra do celular aumentada, vira uma só. */
export const classeGradeOpcoes =
  "grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-3";
