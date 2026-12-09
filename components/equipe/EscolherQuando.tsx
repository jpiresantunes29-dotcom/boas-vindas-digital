"use client";

import { useState } from "react";
import { diaAmigavel, horaCurta, somarDias } from "@/lib/equipe/datas";

// ---------------------------------------------------------------------------
// Calendário
// ---------------------------------------------------------------------------

const MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];
const SEMANA = [
  { curto: "D", nome: "Domingo" },
  { curto: "S", nome: "Segunda" },
  { curto: "T", nome: "Terça" },
  { curto: "Q", nome: "Quarta" },
  { curto: "Q", nome: "Quinta" },
  { curto: "S", nome: "Sexta" },
  { curto: "S", nome: "Sábado" },
];
/** Até onde dá para marcar: um ano à frente. */
const MESES_A_FRENTE = 12;

const par = (n: number) => String(n).padStart(2, "0");
const mesDe = (dia: string) => dia.slice(0, 7);

function somarMeses(mes: string, quantidade: number): string {
  const [ano, m] = mes.split("-").map(Number);
  const total = ano * 12 + (m - 1) + quantidade;
  return `${Math.floor(total / 12)}-${par((total % 12) + 1)}`;
}

/** Dias do mês com espaços vazios antes do dia 1, para alinhar com a semana. */
function diasDoMes(mes: string): (string | null)[] {
  const [ano, m] = mes.split("-").map(Number);
  const primeiro = new Date(Date.UTC(ano, m - 1, 1)).getUTCDay();
  const quantos = new Date(Date.UTC(ano, m, 0)).getUTCDate();
  return [
    ...Array<null>(primeiro).fill(null),
    ...Array.from({ length: quantos }, (_, i) => `${mes}-${par(i + 1)}`),
  ];
}

const classeSeta =
  "flex min-h-[56px] min-w-[56px] items-center justify-center rounded-xl border-2 border-navy/40 bg-white text-2xl text-navy " +
  "disabled:opacity-30 focus:outline-none focus-visible:ring-4 focus-visible:ring-gold/60";

export function Calendario({
  hoje,
  valor,
  aoEscolher,
}: {
  hoje: string;
  valor: string;
  aoEscolher: (dia: string) => void;
}) {
  const [mes, setMes] = useState(mesDe(valor || hoje));
  const primeiroMes = mesDe(hoje);
  const ultimoMes = somarMeses(primeiroMes, MESES_A_FRENTE);
  const [ano, numero] = mes.split("-").map(Number);

  return (
    <div className="flex flex-col gap-3" role="group" aria-labelledby="titulo-calendario">
      <p id="titulo-calendario" className="font-medium">
        Dia
      </p>

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          className={classeSeta}
          disabled={mes <= primeiroMes}
          onClick={() => setMes(somarMeses(mes, -1))}
          aria-label="Mês anterior"
        >
          ‹
        </button>
        <p className="font-display text-xl font-semibold text-navy" aria-live="polite">
          {MESES[numero - 1]} de {ano}
        </p>
        <button
          type="button"
          className={classeSeta}
          disabled={mes >= ultimoMes}
          onClick={() => setMes(somarMeses(mes, 1))}
          aria-label="Próximo mês"
        >
          ›
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {SEMANA.map((d) => (
          <abbr key={d.nome} title={d.nome} className="py-1 text-base font-semibold text-ink-muted no-underline">
            {d.curto}
          </abbr>
        ))}
        {diasDoMes(mes).map((dia, i) => {
          if (!dia) return <span key={`vazio-${i}`} />;
          const passado = dia < hoje;
          const escolhido = dia === valor;
          const ehHoje = dia === hoje;
          return (
            <button
              key={dia}
              type="button"
              disabled={passado}
              aria-pressed={escolhido}
              aria-label={diaAmigavel(dia, hoje)}
              onClick={() => aoEscolher(dia)}
              className={`flex aspect-square min-h-[44px] items-center justify-center rounded-xl text-lg font-semibold
                focus:outline-none focus-visible:ring-4 focus-visible:ring-gold/60 ${
                  escolhido
                    ? "bg-navy text-white"
                    : passado
                      ? "text-ink-muted/40"
                      : ehHoje
                        ? "border-2 border-gold bg-gold-soft text-navy"
                        : "border-2 border-navy/15 bg-white text-navy hover:bg-cream-2"
                }`}
            >
              {Number(dia.slice(8))}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        {[hoje, somarDias(hoje, 1)].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => {
              setMes(mesDe(d));
              aoEscolher(d);
            }}
            className="min-h-[48px] rounded-xl border-2 border-navy/30 bg-white px-4 font-semibold text-navy
              focus:outline-none focus-visible:ring-4 focus-visible:ring-gold/60"
          >
            {diaAmigavel(d, hoje)}
          </button>
        ))}
      </div>

      <p className={valor ? "rounded-xl bg-cream-2 px-4 py-3 font-semibold" : "text-base text-ink-muted"}>
        {valor ? `Escolhido: ${diaAmigavel(valor, hoje)}` : "Toque no dia da visita."}
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Horário
// ---------------------------------------------------------------------------

function horarios(de: number, ate: number): string[] {
  const lista: string[] = [];
  for (let minutos = de * 60; minutos < ate * 60; minutos += 30) {
    lista.push(`${par(Math.floor(minutos / 60))}:${par(minutos % 60)}`);
  }
  return lista;
}

const PERIODOS = [
  { nome: "Manhã", horarios: horarios(8, 12) },
  { nome: "Tarde", horarios: horarios(12, 18) },
  { nome: "Noite", horarios: horarios(18, 22) },
];

export function EscolherHorario({
  valor,
  aoEscolher,
}: {
  valor: string;
  aoEscolher: (hora: string) => void;
}) {
  const conhecido = PERIODOS.some((p) => p.horarios.includes(valor));
  const [outro, setOutro] = useState(Boolean(valor) && !conhecido);

  return (
    <div className="flex flex-col gap-4" role="group" aria-labelledby="titulo-horario">
      <p id="titulo-horario" className="font-medium">
        Horário
      </p>

      {PERIODOS.map((periodo) => (
        <div key={periodo.nome} className="flex flex-col gap-2">
          <p className="text-base font-semibold text-ink-muted">{periodo.nome}</p>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,4.75rem),1fr))] gap-2">
            {periodo.horarios.map((h) => (
              <button
                key={h}
                type="button"
                aria-pressed={h === valor}
                onClick={() => {
                  setOutro(false);
                  aoEscolher(h);
                }}
                className={`min-h-[52px] rounded-xl text-lg font-semibold focus:outline-none focus-visible:ring-4 focus-visible:ring-gold/60 ${
                  h === valor ? "bg-navy text-white" : "border-2 border-navy/15 bg-white text-navy hover:bg-cream-2"
                }`}
              >
                {horaCurta(h)}
              </button>
            ))}
          </div>
        </div>
      ))}

      {outro ? (
        <label className="flex flex-col gap-2">
          <span className="font-medium">Outro horário</span>
          <input
            type="time"
            value={valor}
            onChange={(e) => aoEscolher(e.target.value)}
            className="min-h-[56px] rounded-xl border-2 border-navy/30 bg-white px-4 text-lg text-navy focus:outline-none focus:ring-4 focus:ring-gold/50"
          />
        </label>
      ) : (
        <button
          type="button"
          onClick={() => setOutro(true)}
          className="self-start py-2 underline underline-offset-4"
        >
          Outro horário
        </button>
      )}

      <p className={valor ? "rounded-xl bg-cream-2 px-4 py-3 font-semibold" : "text-base text-ink-muted"}>
        {valor ? `Escolhido: ${horaCurta(valor)}` : "Toque no horário da visita."}
      </p>
    </div>
  );
}
