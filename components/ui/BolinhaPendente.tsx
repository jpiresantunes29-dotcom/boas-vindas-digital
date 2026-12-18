/** Bolinha vermelha com "!": algo do cadastro ainda falta. */
export function BolinhaPendente({ rotulo = "Falta preencher", grande }: { rotulo?: string; grande?: boolean }) {
  return (
    <span
      role="img"
      aria-label={rotulo}
      title={rotulo}
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-[#c8261d] font-extrabold leading-none text-white ${
        grande ? "size-7 text-base" : "size-5 text-[0.8rem]"
      }`}
    >
      !
    </span>
  );
}
