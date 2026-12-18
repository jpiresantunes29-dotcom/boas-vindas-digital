"use client";

import { useState } from "react";
import { Campo } from "@/components/ui/Campo";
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
  pendente?: boolean;
};

// ---------------------------------------------------------------------------
// Conversão entre o que se digita (DD/MM/AAAA) e o que se envia (AAAA-MM-DD)
// ---------------------------------------------------------------------------

function paraTela(valor?: string | null): string {
  const [, ano, mes, dia] = valor?.match(/^(\d{4})-(\d{2})-(\d{2})$/) ?? [];
  return dia ? `${dia}/${mes}/${ano}` : "";
}

function mascarar(texto: string): string {
  // Preenchimento automático do navegador pode vir no formato do envio.
  const digitos = (paraTela(texto) || texto)
    // Quem digita a barra depois de um número só ("5/") quer dizer "05".
    .replace(/(^|\/)(\d)(?=\/)/g, "$10$2")
    .replace(/\D/g, "")
    .slice(0, 8);
  return [digitos.slice(0, 2), digitos.slice(2, 4), digitos.slice(4)].filter(Boolean).join("/");
}

function paraEnvio(texto: string): string {
  if (!texto) return "";
  const [, dia, mes, ano] = texto.match(/^(\d{2})\/(\d{2})\/(\d{4})$/) ?? [];
  return ano ? `${ano}-${mes}-${dia}` : "incompleta";
}

// ---------------------------------------------------------------------------
// Campo
// ---------------------------------------------------------------------------

/**
 * Data num campo só, com as barras colocadas sozinhas. O calendário do celular
 * obriga a voltar década por década, o que é difícil para quem tem mais idade.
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
  pendente,
}: CampoDataProps) {
  const [texto, setTexto] = useState(() => paraTela(valorInicial));

  // O rascunho do formulário só chega depois que o campo já está na tela.
  const [anterior, setAnterior] = useState(valorInicial);
  if (valorInicial !== anterior) {
    setAnterior(valorInicial);
    if (paraTela(valorInicial)) setTexto(paraTela(valorInicial));
  }

  return (
    <Campo id={id} rotulo={rotulo} erro={erro} obrigatorio={obrigatorio} pendente={pendente}>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete={propria ? "bday" : "off"}
        placeholder="DD/MM/AAAA"
        value={texto}
        aria-invalid={Boolean(erro)}
        aria-describedby={erro ? `${id}-erro` : undefined}
        className={classeInput}
        onChange={(e) => {
          const novo = mascarar(e.target.value);
          setTexto(novo);
          aoMudar?.(paraEnvio(novo));
        }}
      />
      {name && <input type="hidden" name={name} value={paraEnvio(texto)} />}
    </Campo>
  );
}
