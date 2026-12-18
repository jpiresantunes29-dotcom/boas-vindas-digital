"use client";

import { useState } from "react";
import {
  assumirVisita,
  contarComoFoi,
  desistirDaVisita,
  marcarDiaDaVisita,
} from "@/app/actions/pedidos";
import { CampoDia, CampoHora } from "@/components/equipe/EscolherQuando";
import { FormularioAcao, Mensagem, useEnvio } from "@/components/equipe/formularios";
import { Botao } from "@/components/ui/Botao";
import { Campo } from "@/components/ui/Campo";
import { classeTextarea } from "@/components/ui/estilos";
import type { SituacaoVisita } from "@/lib/equipe/tipos";

// O que o casal faz com a visita: assumir, marcar o dia, desistir e contar como foi.

export type Identidade = { visitaId: string; equipeId?: string; assinatura?: string };

type Props = {
  identidade: Identidade;
  situacao: SituacaoVisita;
  data: string | null;
  hora: string | null;
  hoje: string;
  nomePessoa: string;
  /** Pode tocar em "Nós vamos" (é de um casal ativo e o pedido ainda espera). */
  podeAssumir: boolean;
  /** Já é a visita do casal desta pessoa (ou é o responsável). */
  podeCuidar: boolean;
};

function ocultos(identidade: Identidade): Record<string, string> {
  return Object.fromEntries(Object.entries(identidade).filter(([, v]) => v)) as Record<string, string>;
}

export function AcoesDoCasal(props: Props) {
  const { identidade, situacao, data, hora, hoje, nomePessoa, podeAssumir, podeCuidar } = props;
  const valores = ocultos(identidade);

  if (situacao === "aguardando") {
    if (!podeAssumir) return null;
    return (
      <div className="flex flex-col gap-3 rounded-lg border-2 border-ink bg-white p-5">
        <p className="text-2xl font-semibold">Vocês podem ir?</p>
        <p>O primeiro casal que tocar no botão fica com a visita. Os outros casais são avisados.</p>
        <FormularioAcao acao={assumirVisita} botao="Nós vamos" ocultos={valores} />
      </div>
    );
  }

  if (!podeCuidar || ["realizada", "cancelada"].includes(situacao)) return null;
  const passouODia = Boolean(data && data <= hoje && ["marcada", "confirmada"].includes(situacao));

  return (
    <>
      {passouODia && <ComoFoi valores={valores} />}
      <MarcarDia valores={valores} data={data} hora={hora} hoje={hoje} nomePessoa={nomePessoa} />
      <details className="rounded-lg border border-border bg-white px-5 py-2">
        <summary className="cursor-pointer py-3 underline underline-offset-4">Não vamos conseguir ir</summary>
        <p className="pb-3">O pedido volta para os outros casais, e o responsável fica sabendo.</p>
        <FormularioAcao
          acao={desistirDaVisita}
          botao="Sim, passar para outro casal"
          variante="perigo"
          ocultos={valores}
        />
      </details>
    </>
  );
}

function MarcarDia({
  valores,
  data,
  hora,
  hoje,
  nomePessoa,
}: {
  valores: Record<string, string>;
  data: string | null;
  hora: string | null;
  hoje: string;
  nomePessoa: string;
}) {
  const { estado, enviando, propsForm } = useEnvio(marcarDiaDaVisita);
  const [dia, setDia] = useState(data && data >= hoje ? data : "");
  const [horario, setHorario] = useState(hora?.slice(0, 5) ?? "");

  return (
    <form {...propsForm} className="flex flex-col gap-4 rounded-lg border border-border bg-white p-5">
      <p className="text-2xl font-semibold">{data ? "Mudar o dia" : "Marcar o dia"}</p>
      <p>{data ? "Combinou outro dia com a pessoa? Escolha aqui." : `Depois de combinar com ${nomePessoa}, escolha o dia e o horário.`}</p>
      {Object.entries(valores).map(([nome, valor]) => (
        <input key={nome} type="hidden" name={nome} value={valor} />
      ))}
      <input type="hidden" name="data" value={dia} />
      <input type="hidden" name="hora" value={horario} />
      <CampoDia hoje={hoje} valor={dia} aoEscolher={setDia} />
      <CampoHora valor={horario} aoEscolher={setHorario} />
      <Mensagem estado={estado} />
      <Botao type="submit" disabled={enviando}>
        {enviando ? "Aguarde…" : data ? "Salvar o novo dia" : "Marcar este dia"}
      </Botao>
    </form>
  );
}

function ComoFoi({ valores }: { valores: Record<string, string> }) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border-2 border-ink bg-white p-5">
      <p className="text-2xl font-semibold">Como foi a visita?</p>
      <FormularioAcao acao={contarComoFoi} botao="Salvar" ocultos={valores}>
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">Como foi?</legend>
          {[
            ["realizada", "A visita aconteceu"],
            ["remarcar", "Precisa de outro dia"],
          ].map(([valor, rotulo]) => (
            <label
              key={valor}
              className="flex min-h-[56px] items-center gap-3 rounded-md border-2 border-field bg-white px-4 has-[:checked]:border-ink has-[:checked]:bg-accent-soft"
            >
              <input type="radio" name="resultado" value={valor} className="size-6 accent-ink" />
              {rotulo}
            </label>
          ))}
        </fieldset>
        <Campo id="como-foi" rotulo="Quer anotar algo? (opcional)">
          <textarea id="como-foi" name="texto" maxLength={2000} className={classeTextarea} />
        </Campo>
      </FormularioAcao>
    </div>
  );
}
