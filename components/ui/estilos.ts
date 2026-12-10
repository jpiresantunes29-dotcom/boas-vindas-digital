export const classeInput =
  "min-h-[56px] w-full rounded-md border-2 border-field bg-white px-4 text-[1.125rem] text-ink " +
  "placeholder:text-ink-muted focus:border-ink focus:outline-none focus:ring-4 focus:ring-accent " +
  "aria-[invalid=true]:border-error";

export const classeTextarea = `${classeInput} min-h-[112px] py-3`;

const BASE_BOTAO =
  "inline-flex min-h-[56px] items-center justify-center rounded-full border-2 px-6 py-2 text-center text-base font-bold uppercase tracking-[0.08em] " +
  "transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-accent disabled:cursor-not-allowed disabled:border-border disabled:bg-white disabled:text-ink-muted";

const VARIANTES = {
  primario: "border-accent bg-accent text-ink hover:border-ink hover:bg-ink hover:text-white",
  secundario: "border-wood bg-white text-wood hover:bg-wood hover:text-white",
  perigo: "border-error bg-white text-error hover:bg-error-soft",
};

export type VarianteBotao = keyof typeof VARIANTES;

/** Mesmo visual para <button> e para links com cara de botão. */
export function classeBotao(variante: VarianteBotao = "primario"): string {
  return `${BASE_BOTAO} ${VARIANTES[variante]}`;
}

/** "Voltar" discreto: texto com seta, ainda com área de toque grande. */
export const classeVoltar =
  "nao-imprimir -ml-2 inline-flex min-h-[44px] items-center gap-1 self-start rounded-md px-2 text-base font-semibold text-ink-muted " +
  "hover:text-ink focus:outline-none focus-visible:ring-4 focus-visible:ring-accent";

/** Caixa que separa uma parte do formulário das outras. */
export const classePainel = "flex flex-col gap-5 rounded-md border-2 border-t-8 border-wood bg-white p-5";

/** Colunas conforme couberem: com a letra do celular aumentada, vira uma só. */
export const classeGradeOpcoes =
  "grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-3";
