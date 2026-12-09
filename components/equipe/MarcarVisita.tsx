"use client";

import { useEffect, useState } from "react";
import { salvarVisita } from "@/app/actions/equipe/visitas";
import { Mensagem, useEnvio } from "@/components/equipe/formularios";
import { Botao } from "@/components/ui/Botao";
import { Campo } from "@/components/ui/Campo";
import { classeInput, classeTextarea } from "@/components/ui/estilos";
import { diaAmigavel, horaCurta, somarDias } from "@/lib/equipe/datas";

export type OpcaoPessoa = {
  id: string;
  nome: string;
  endereco: string;
  pediu: boolean;
  menor: boolean;
};

export type OcupacaoEquipe = { visitaId: string; equipeId: string; data: string; hora: string };

type MarcarVisitaProps = {
  hoje: string;
  pessoas: OpcaoPessoa[];
  equipe: { id: string; nome: string }[];
  ocupacao: OcupacaoEquipe[];
  pessoaInicial?: string;
  /** Presente quando é para mudar uma visita que já existe. */
  visita?: {
    id: string;
    data: string;
    hora: string;
    endereco: string;
    observacao: string;
    equipe: string[];
  };
};

const HORARIOS = Array.from({ length: 28 }, (_, i) => {
  const minutos = 8 * 60 + i * 30;
  const par = (n: number) => String(n).padStart(2, "0");
  return `${par(Math.floor(minutos / 60))}:${par(minutos % 60)}`;
});

const SEM_ACENTO = /\p{Diacritic}/gu;
const simplificar = (t: string) => t.normalize("NFD").replace(SEM_ACENTO, "").toLowerCase();

export function MarcarVisita({
  hoje,
  pessoas,
  equipe,
  ocupacao,
  pessoaInicial,
  visita,
}: MarcarVisitaProps) {
  const { estado, enviando, propsForm } = useEnvio(salvarVisita);
  const mudando = Boolean(visita);
  const inicial = pessoas.find((p) => p.id === pessoaInicial);

  const primeiroPasso = inicial ? 2 : 1;
  const [passo, setPasso] = useState(primeiroPasso);
  const [aviso, setAviso] = useState("");
  const [busca, setBusca] = useState("");
  const [pessoaId, setPessoaId] = useState(inicial?.id ?? "");
  const [data, setData] = useState(visita && visita.data >= hoje ? visita.data : "");
  const [outraData, setOutraData] = useState(
    Boolean(visita && visita.data > somarDias(hoje, 20))
  );
  const [hora, setHora] = useState(visita?.hora.slice(0, 5) ?? "");
  const [endereco, setEndereco] = useState(visita?.endereco ?? inicial?.endereco ?? "");
  const [escolhidos, setEscolhidos] = useState<string[]>(visita?.equipe ?? []);
  const [aceitou, setAceitou] = useState(false);
  const [comResponsavel, setComResponsavel] = useState(false);

  const pessoa = pessoas.find((p) => p.id === pessoaId);
  const dias = Array.from({ length: 21 }, (_, i) => somarDias(hoje, i));
  const horarios = hora && !HORARIOS.includes(hora) ? [hora, ...HORARIOS] : HORARIOS;
  const encontradas = pessoas.filter((p) =>
    busca ? simplificar(p.nome).includes(simplificar(busca)) : p.pediu || p.id === pessoaId
  );

  const ocupado = (equipeId: string) =>
    ocupacao.some(
      (o) =>
        o.equipeId === equipeId &&
        o.visitaId !== visita?.id &&
        o.data === data &&
        o.hora.slice(0, 5) === hora
    );
  const conflitos = equipe.filter((m) => escolhidos.includes(m.id) && ocupado(m.id));

  // O "voltar" do celular volta um passo, em vez de sair da tela e perder tudo.
  useEffect(() => {
    const aoVoltar = (evento: PopStateEvent) => {
      setAviso("");
      setPasso(evento.state?.passo ?? primeiroPasso);
    };
    window.addEventListener("popstate", aoVoltar);
    return () => window.removeEventListener("popstate", aoVoltar);
  }, [primeiroPasso]);

  const { ref } = propsForm;
  useEffect(() => {
    if (passo !== primeiroPasso) ref.current?.scrollIntoView?.({ block: "start" });
  }, [passo, primeiroPasso, ref]);

  function avancar() {
    let falta = "";
    if (passo === 1) {
      if (!pessoa) falta = "Escolha quem será visitado.";
      else if (!pessoa.pediu && !aceitou) falta = "Confirme que a pessoa aceitou receber a visita.";
      else if (pessoa.menor && !comResponsavel)
        falta = "Confirme que o responsável pelo menor estará presente.";
    } else if (!data) falta = "Escolha o dia.";
    else if (!hora) falta = "Escolha o horário.";
    else if (endereco.trim().length < 3) falta = "Informe o endereço.";
    setAviso(falta);
    if (falta) return;
    window.history.pushState({ passo: passo + 1 }, "");
    setPasso(passo + 1);
  }

  const mostrar = (numero: number) => (mudando || passo === numero ? "flex flex-col gap-4" : "hidden");

  return (
    <form {...propsForm} onChange={() => setAviso("")} className="flex flex-col gap-6">
      {visita && <input type="hidden" name="visitaId" value={visita.id} />}
      <input type="hidden" name="pessoaId" value={pessoaId} />
      <input type="hidden" name="data" value={data} />

      {!mudando && <p className="font-semibold">Passo {passo} de 3</p>}

      {!mudando && (
        <fieldset className={mostrar(1)}>
          <legend className="mb-3 text-2xl font-semibold">Quem será visitado?</legend>
          <Campo id="busca" rotulo="Procurar pelo nome" dica="Sem busca, aparecem os que pediram visita.">
            <input
              id="busca"
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
              className={classeInput}
            />
          </Campo>
          {encontradas.slice(0, 30).map((p) => (
            <label key={p.id} className="flex min-h-[56px] items-center gap-3 rounded-xl border-2 border-navy/30 bg-white px-4 py-2 has-[:checked]:border-navy has-[:checked]:bg-gold-soft">
              <input
                type="radio"
                name="escolha"
                className="size-6 accent-navy"
                checked={p.id === pessoaId}
                onChange={() => {
                  setPessoaId(p.id);
                  setEndereco(p.endereco);
                  setAceitou(false);
                  setComResponsavel(false);
                }}
              />
              {p.nome}
              {p.pediu && <span className="text-base text-ink-muted">· pediu visita</span>}
            </label>
          ))}
          {encontradas.length === 0 && <p>Ninguém encontrado. Digite o nome na busca.</p>}
          {pessoa && !pessoa.pediu && (
            <Marcacao nome="aceitouVisita" marcado={aceitou} aoMudar={setAceitou}>
              {pessoa.nome} aceitou receber a visita
            </Marcacao>
          )}
          {pessoa?.menor && (
            <Marcacao nome="comResponsavel" marcado={comResponsavel} aoMudar={setComResponsavel}>
              É menor de 18 anos: o responsável estará presente
            </Marcacao>
          )}
        </fieldset>
      )}

      <fieldset className={mostrar(2)}>
        <legend className="mb-3 text-2xl font-semibold">Quando e onde?</legend>
        <Campo id="dia" rotulo="Dia">
          <select
            id="dia"
            className={classeInput}
            value={outraData ? "outra" : data}
            onChange={(e) => {
              setOutraData(e.target.value === "outra");
              setData(e.target.value === "outra" ? "" : e.target.value);
            }}
          >
            <option value="">Escolha o dia</option>
            {dias.map((d) => (
              <option key={d} value={d}>
                {diaAmigavel(d, hoje)}
              </option>
            ))}
            <option value="outra">Outro dia, mais para frente</option>
          </select>
        </Campo>
        {outraData && (
          <Campo id="outro-dia" rotulo="Qual dia?">
            <input
              id="outro-dia"
              type="date"
              min={hoje}
              value={data}
              onChange={(e) => setData(e.target.value)}
              className={classeInput}
            />
          </Campo>
        )}
        <Campo id="hora" rotulo="Horário">
          <select id="hora" name="hora" className={classeInput} value={hora} onChange={(e) => setHora(e.target.value)}>
            <option value="">Escolha o horário</option>
            {horarios.map((h) => (
              <option key={h} value={h}>
                {horaCurta(h)}
              </option>
            ))}
          </select>
        </Campo>
        <Campo id="endereco" rotulo="Endereço">
          <textarea
            id="endereco"
            name="endereco"
            className={classeTextarea}
            value={endereco}
            onChange={(e) => setEndereco(e.target.value)}
          />
        </Campo>
      </fieldset>

      <fieldset className={mostrar(3)}>
        <legend className="mb-3 text-2xl font-semibold">Quem vai?</legend>
        {equipe.map((m) => (
          <Marcacao
            key={m.id}
            nome="equipe"
            valor={m.id}
            marcado={escolhidos.includes(m.id)}
            aoMudar={(sim) =>
              setEscolhidos(sim ? [...escolhidos, m.id] : escolhidos.filter((id) => id !== m.id))
            }
          >
            {m.nome}
            {data && hora && ocupado(m.id) && " (já tem visita neste horário)"}
          </Marcacao>
        ))}
        {conflitos.length > 0 && (
          <p role="alert" className="rounded-xl border-2 border-error bg-error-soft p-3 text-error">
            Atenção: {conflitos.map((m) => m.nome).join(", ")} já tem outra visita neste dia e
            horário.
          </p>
        )}
        <Campo id="observacao" rotulo="Recado para quem vai (opcional)">
          <textarea
            id="observacao"
            name="observacao"
            className={classeTextarea}
            defaultValue={visita?.observacao}
          />
        </Campo>
      </fieldset>

      {aviso && (
        <p role="alert" className="rounded-xl border-2 border-error bg-error-soft px-4 py-3 text-error">
          {aviso}
        </p>
      )}
      <Mensagem estado={estado} />

      <div className="flex flex-col gap-3">
        {!mudando && passo < 3 ? (
          <Botao key="continuar" type="button" onClick={avancar}>
            Continuar
          </Botao>
        ) : (
          <Botao key="salvar" type="submit" disabled={enviando}>
            {enviando ? "Salvando…" : mudando ? "Salvar mudança" : "Marcar visita"}
          </Botao>
        )}
        {!mudando && passo > 1 && (
          <Botao type="button" variante="secundario" onClick={() => window.history.back()}>
            Passo anterior
          </Botao>
        )}
      </div>
    </form>
  );
}

function Marcacao({
  nome,
  valor = "sim",
  marcado,
  aoMudar,
  children,
}: {
  nome: string;
  valor?: string;
  marcado: boolean;
  aoMudar: (sim: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex min-h-[56px] items-center gap-3 rounded-xl border-2 border-navy/30 bg-white px-4 py-2 has-[:checked]:border-navy has-[:checked]:bg-gold-soft">
      <input
        type="checkbox"
        name={nome}
        value={valor}
        checked={marcado}
        onChange={(e) => aoMudar(e.target.checked)}
        className="size-6 shrink-0 accent-navy"
      />
      <span>{children}</span>
    </label>
  );
}
