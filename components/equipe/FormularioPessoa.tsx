"use client";

import { salvarPessoa } from "@/app/actions/equipe/pessoas";
import { CamposPessoa } from "@/components/equipe/CamposPessoa";
import { Mensagem, useEnvio } from "@/components/equipe/formularios";
import { Botao } from "@/components/ui/Botao";
import { Campo } from "@/components/ui/Campo";
import { classeInput, classeTextarea } from "@/components/ui/estilos";
import type { Pessoa } from "@/lib/equipe/tipos";

export function FormularioPessoa({ pessoa }: { pessoa?: Pessoa }) {
  const { estado, enviando, propsForm } = useEnvio(salvarPessoa);
  return (
    <form {...propsForm} noValidate className="form-em-duas-colunas flex flex-col gap-5">
      {pessoa && <input type="hidden" name="pessoaId" value={pessoa.id} />}

      <Campo id="tipo" rotulo="É visitante ou membro?">
        <select id="tipo" name="tipo" defaultValue={pessoa?.tipo ?? "membro"} className={classeInput}>
          <option value="visitante">Visitante</option>
          <option value="membro">Membro</option>
        </select>
      </Campo>

      <CamposPessoa pessoa={pessoa} erros={estado.campos} />

      <Marcar nome="pediu_visita" marcado={Boolean(pessoa?.pediu_visita_em)}>
        Pediu para receber uma visita
      </Marcar>
      <Marcar
        nome="nao_quer_mensagens"
        marcado={pessoa ? !pessoa.receber_mensagens || Boolean(pessoa.parou_mensagens_em) : false}
      >
        Pediu para não receber mensagens automáticas (falou com alguém da equipe)
      </Marcar>
      <Marcar nome="autorizacao_responsavel" marcado={Boolean(pessoa?.autorizacao_responsavel)}>
        Menor de idade: o responsável autorizou as mensagens
      </Marcar>

      <Campo id="observacoes" rotulo="Observações (opcional)">
        <textarea
          id="observacoes"
          name="observacoes"
          defaultValue={pessoa?.observacoes ?? ""}
          className={classeTextarea}
        />
      </Campo>

      <Mensagem estado={estado} />
      <Botao type="submit" disabled={enviando}>
        {enviando ? "Salvando…" : "Salvar ficha"}
      </Botao>
    </form>
  );
}

function Marcar({
  nome,
  marcado,
  children,
}: {
  nome: string;
  marcado: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="flex min-h-[56px] items-center gap-3 rounded-md border-2 border-field bg-white px-4 py-2 has-[:checked]:border-ink has-[:checked]:bg-accent-soft">
      <input
        type="checkbox"
        name={nome}
        value="sim"
        defaultChecked={marcado}
        className="size-6 shrink-0 accent-ink"
      />
      <span>{children}</span>
    </label>
  );
}
