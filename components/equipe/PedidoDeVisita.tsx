"use client";

import { useState, type ReactNode } from "react";
import { mudarVisita, novoPedido } from "@/app/actions/equipe/visitas";
import { CampoDia, CampoHora } from "@/components/equipe/EscolherQuando";
import { Mensagem, useEnvio } from "@/components/equipe/formularios";
import { Botao } from "@/components/ui/Botao";
import { Campo } from "@/components/ui/Campo";
import { classeInput, classeTextarea } from "@/components/ui/estilos";

// ---------------------------------------------------------------------------
// Novo pedido: quem será visitado e onde. Sem dia e sem quem vai.
// ---------------------------------------------------------------------------

export type OpcaoPessoa = { id: string; nome: string; endereco: string; pediu: boolean; menor: boolean };

const SEM_ACENTO = /\p{Diacritic}/gu;
const simplificar = (t: string) => t.normalize("NFD").replace(SEM_ACENTO, "").toLowerCase();

export function NovoPedido({ pessoas, pessoaInicial }: { pessoas: OpcaoPessoa[]; pessoaInicial?: string }) {
  const { estado, enviando, propsForm } = useEnvio(novoPedido);
  const inicial = pessoas.find((p) => p.id === pessoaInicial);
  const [busca, setBusca] = useState("");
  const [pessoaId, setPessoaId] = useState(inicial?.id ?? "");
  const [endereco, setEndereco] = useState(inicial?.endereco ?? "");
  const pessoa = pessoas.find((p) => p.id === pessoaId);
  const encontradas = pessoas.filter((p) =>
    busca ? simplificar(p.nome).includes(simplificar(busca)) : p.pediu || p.id === pessoaId
  );

  return (
    <form {...propsForm} className="flex flex-col gap-6">
      <input type="hidden" name="pessoaId" value={pessoaId} />
      <p>
        O pedido vai para <strong>todos os casais</strong> pelo WhatsApp. O primeiro casal que aceitar fica com a
        visita e combina o dia com a pessoa.
      </p>

      <fieldset className="flex flex-col gap-4">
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
          <label
            key={p.id}
            className="flex min-h-[56px] items-center gap-3 rounded-md border-2 border-field bg-white px-4 py-2 has-[:checked]:border-ink has-[:checked]:bg-accent-soft"
          >
            <input
              type="radio"
              name="escolha"
              className="size-6 accent-ink"
              checked={p.id === pessoaId}
              onChange={() => {
                setPessoaId(p.id);
                setEndereco(p.endereco);
              }}
            />
            {p.nome}
            {p.pediu && <span className="text-base text-ink-muted">· pediu visita</span>}
          </label>
        ))}
        {encontradas.length === 0 && <p>Ninguém encontrado. Digite o nome na busca.</p>}
        {pessoa && !pessoa.pediu && <Marcacao nome="aceitouVisita">{pessoa.nome} aceitou receber a visita</Marcacao>}
        {pessoa?.menor && (
          <Marcacao nome="comResponsavel">É menor de 18 anos: o responsável estará presente</Marcacao>
        )}
      </fieldset>

      <div className="flex flex-col gap-6">
        <Campo id="endereco" rotulo="Endereço da visita">
          <textarea
            id="endereco"
            name="endereco"
            className={classeTextarea}
            value={endereco}
            onChange={(e) => setEndereco(e.target.value)}
          />
        </Campo>
        <Campo id="observacao" rotulo="Recado para o casal (opcional)">
          <textarea id="observacao" name="observacao" maxLength={500} className={classeTextarea} />
        </Campo>
      </div>

      <Mensagem estado={estado} />
      <Botao type="submit" disabled={enviando}>
        {enviando ? "Enviando…" : "Enviar pedido para os casais"}
      </Botao>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Mudar: endereço, recado, casal e (se já combinado) dia e hora
// ---------------------------------------------------------------------------

export function MudarVisita({
  visita,
  casais,
  hoje,
}: {
  visita: { id: string; data: string | null; hora: string | null; endereco: string; observacao: string; casalId: string };
  casais: { id: string; nome: string }[];
  hoje: string;
}) {
  const { estado, enviando, propsForm } = useEnvio(mudarVisita);
  const [data, setData] = useState(visita.data && visita.data >= hoje ? visita.data : "");
  const [hora, setHora] = useState(visita.hora?.slice(0, 5) ?? "");

  return (
    <form {...propsForm} className="flex flex-col gap-6">
      <input type="hidden" name="visitaId" value={visita.id} />
      <input type="hidden" name="data" value={data} />
      <input type="hidden" name="hora" value={hora} />

      <Campo id="casalId" rotulo="Casal que vai">
        <select id="casalId" name="casalId" defaultValue={visita.casalId} className={classeInput}>
          <option value="">Ainda nenhum (esperando um casal assumir)</option>
          {casais.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
      </Campo>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-1 text-2xl font-semibold">Dia combinado</legend>
        <p className="text-base text-ink-muted">Deixe em branco se o casal ainda está combinando com a pessoa.</p>
        <CampoDia hoje={hoje} valor={data} aoEscolher={setData} />
        <CampoHora valor={hora} aoEscolher={setHora} />
        {(data || hora) && (
          <button
            type="button"
            className="self-start underline underline-offset-4"
            onClick={() => {
              setData("");
              setHora("");
            }}
          >
            Tirar o dia (voltar para combinar)
          </button>
        )}
      </fieldset>

      <Campo id="endereco" rotulo="Endereço">
        <textarea id="endereco" name="endereco" defaultValue={visita.endereco} className={classeTextarea} />
      </Campo>
      <Campo id="observacao" rotulo="Recado para o casal (opcional)">
        <textarea id="observacao" name="observacao" defaultValue={visita.observacao} maxLength={500} className={classeTextarea} />
      </Campo>

      <Mensagem estado={estado} />
      <Botao type="submit" disabled={enviando}>
        {enviando ? "Salvando…" : "Salvar mudança"}
      </Botao>
    </form>
  );
}

function Marcacao({ nome, children }: { nome: string; children: ReactNode }) {
  return (
    <label className="flex min-h-[56px] items-center gap-3 rounded-md border-2 border-field bg-white px-4 py-2 has-[:checked]:border-ink has-[:checked]:bg-accent-soft">
      <input type="checkbox" name={nome} value="sim" className="size-6 shrink-0 accent-ink" />
      <span>{children}</span>
    </label>
  );
}
