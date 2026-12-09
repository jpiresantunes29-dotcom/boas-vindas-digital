/** Quem criou e mantém o sistema, no pé das telas. */
export const CRIADOR = "João Pedro Pires Antunes";

export function Creditos() {
  return (
    <p className="nao-imprimir mt-6 text-center text-sm text-ink-muted">
      Sistema criado e mantido por {CRIADOR}
    </p>
  );
}
