"use client";

import { useRef } from "react";
import { diaAmigavel, horaCurta } from "@/lib/equipe/datas";

// ---------------------------------------------------------------------------
// Dia e horário pelo seletor do próprio celular (ou computador)
// ---------------------------------------------------------------------------

const classeCampo =
  "min-h-[56px] w-full cursor-pointer rounded-xl border-2 border-navy/30 bg-white px-4 text-[1.125rem] text-navy " +
  "focus:border-navy focus:outline-none focus:ring-4 focus:ring-gold/50";

/** Abre o seletor do sistema ao tocar em qualquer parte do campo, não só no ícone. */
function abrirSeletor(campo: HTMLInputElement | null) {
  try {
    campo?.showPicker();
  } catch {
    // Navegador antigo: o toque no campo já abre o seletor sozinho.
  }
}

function Escolhido({ texto }: { texto: string }) {
  return <p className="rounded-xl bg-cream-2 px-4 py-3 font-semibold">{texto}</p>;
}

export function CampoDia({
  hoje,
  valor,
  aoEscolher,
}: {
  hoje: string;
  valor: string;
  aoEscolher: (dia: string) => void;
}) {
  const campo = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="dia-visita" className="font-medium">
        Dia
      </label>
      <input
        ref={campo}
        id="dia-visita"
        type="date"
        min={hoje}
        value={valor}
        onClick={() => abrirSeletor(campo.current)}
        onChange={(e) => aoEscolher(e.target.value)}
        className={classeCampo}
      />
      {valor && <Escolhido texto={diaAmigavel(valor, hoje)} />}
    </div>
  );
}

export function CampoHora({ valor, aoEscolher }: { valor: string; aoEscolher: (hora: string) => void }) {
  const campo = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="hora-visita" className="font-medium">
        Horário
      </label>
      <input
        ref={campo}
        id="hora-visita"
        type="time"
        step={300}
        value={valor}
        onClick={() => abrirSeletor(campo.current)}
        onChange={(e) => aoEscolher(e.target.value)}
        className={classeCampo}
      />
      {valor && <Escolhido texto={`Às ${horaCurta(valor)}`} />}
    </div>
  );
}
