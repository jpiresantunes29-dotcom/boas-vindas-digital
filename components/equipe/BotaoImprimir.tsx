"use client";

import { Botao } from "@/components/ui/Botao";

export function BotaoImprimir() {
  return (
    <Botao variante="secundario" onClick={() => window.print()} className="nao-imprimir">
      Imprimir a semana
    </Botao>
  );
}
