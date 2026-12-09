"use client";

import { useState } from "react";
import { classeInput } from "@/components/ui/estilos";

type CampoDataProps = {
  id: string;
  rotulo: string;
  /** Nome do campo enviado no formulário, no formato AAAA-MM-DD. */
  name?: string;
  valorInicial?: string | null;
  aoMudar?: (valor: string) => void;
  erro?: string;
  obrigatorio?: boolean;
  /** Preenchimento automático só faz sentido na data da própria pessoa. */
  propria?: boolean;
};

function juntar(dia: string, mes: string, ano: string): string {
  if (!dia && !mes && !ano) return "";
  if (!dia || !mes || ano.length !== 4) return "incompleta";
  return `${ano}-${mes.padStart(2, "0")}-${dia.padStart(2, "0")}`;
}

/**
 * Data em três caixas digitadas. O calendário do celular obriga a voltar
 * década por década, o que é difícil para quem tem mais idade.
 */
export function CampoData({
  id,
  rotulo,
  name,
  valorInicial,
  aoMudar,
  erro,
  obrigatorio,
  propria,
}: CampoDataProps) {
  const [inicialAno = "", inicialMes = "", inicialDia = ""] = valorInicial?.split("-") ?? [];
  const [partes, setPartes] = useState({ dia: inicialDia, mes: inicialMes, ano: inicialAno });

  const caixas = [
    { chave: "dia", rotulo: "Dia", tamanho: 2, auto: "bday-day", largura: "w-[4.5rem]" },
    { chave: "mes", rotulo: "Mês", tamanho: 2, auto: "bday-month", largura: "w-[4.5rem]" },
    { chave: "ano", rotulo: "Ano", tamanho: 4, auto: "bday-year", largura: "w-24" },
  ] as const;

  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={erro ? `${id}-erro` : undefined}>
      <legend className="mb-1 text-[1.125rem] font-medium text-navy">
        {rotulo}
        {obrigatorio && (
          <span aria-hidden="true" className="text-gold-text">
            {" "}
            *
          </span>
        )}
      </legend>
      <div className="flex flex-wrap gap-3">
        {caixas.map((caixa) => (
          <label key={caixa.chave} className={`flex flex-col gap-1 text-base ${caixa.largura}`}>
            {caixa.rotulo}
            <input
              id={`${id}-${caixa.chave}`}
              type="text"
              inputMode="numeric"
              autoComplete={propria ? caixa.auto : "off"}
              maxLength={caixa.tamanho}
              value={partes[caixa.chave]}
              aria-invalid={Boolean(erro)}
              className={classeInput}
              onChange={(e) => {
                const novas = { ...partes, [caixa.chave]: e.target.value.replace(/\D/g, "") };
                setPartes(novas);
                aoMudar?.(juntar(novas.dia, novas.mes, novas.ano));
              }}
            />
          </label>
        ))}
      </div>
      {name && <input type="hidden" name={name} value={juntar(partes.dia, partes.mes, partes.ano)} />}
      {erro && (
        <p id={`${id}-erro`} role="alert" className="text-base text-error">
          <span aria-hidden="true">⚠ </span>
          {erro}
        </p>
      )}
    </fieldset>
  );
}
