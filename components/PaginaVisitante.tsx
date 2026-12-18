"use client";

import { useState } from "react";
import { BarraTopo } from "@/components/BarraTopo";
import { Destaque } from "@/components/Destaque";
import { FormularioVisitante } from "@/components/formulario/FormularioVisitante";
import { TelaSucesso } from "@/components/TelaSucesso";
import { IGREJA } from "@/lib/config/igreja";
import { PAGINAS_PUBLICAS } from "@/lib/navegacao";

type Resultado = { nome: string; recorrente: boolean };

export function PaginaVisitante() {
  const [resultado, setResultado] = useState<Resultado | null>(null);

  // No celular o visitante toca em "Enviar" no fim do formulário, que é bem
  // mais longo que a tela seguinte — sem isso, a tela de sucesso (ou o
  // formulário, ao voltar) apareceria fora da vista.
  function trocarTela(proximo: Resultado | null) {
    setResultado(proximo);
    window.scrollTo({ top: 0 });
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col px-4 pt-0 pb-10 lg:max-w-none lg:px-10">
      <BarraTopo itens={PAGINAS_PUBLICAS} />
      <div className="mb-8">
        {resultado ? (
          <Destaque titulo="Cadastro concluído" />
        ) : (
          <Destaque titulo={`Seja bem-vindo(a) à ${IGREJA.nomeCurto}`}>
            Leva menos de 2 minutos — é só para a gente te conhecer melhor.
          </Destaque>
        )}
      </div>

      {resultado ? (
        <TelaSucesso
          nome={resultado.nome}
          recorrente={resultado.recorrente}
          aoVoltar={() => trocarTela(null)}
        />
      ) : (
        <>
          <FormularioVisitante aoConcluir={trocarTela} />
          {/* Abre em nova aba para não perder o que já foi digitado no
              formulário. A tela de sucesso tem o próprio link no rodapé. */}
          <footer className="mt-auto pt-10 text-center text-base text-ink-muted">
            <a
              href="/privacidade"
              target="_blank"
              rel="noopener"
              className="underline underline-offset-2 hover:text-ink"
            >
              Aviso de privacidade
              <span className="sr-only"> (abre em nova aba)</span>
            </a>
          </footer>
        </>
      )}
    </main>
  );
}
