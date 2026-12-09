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
    <form {...propsForm} noValidate className="flex flex-col gap-5">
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
        nome="receber_mensagens"
        marcado={pessoa ? pessoa.receber_mensagens && !pessoa.parou_mensagens_em : true}
      >
        Pode receber mensagem de aniversário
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
    <label className="flex min-h-[56px] items-center gap-3 rounded-xl border-2 border-navy/30 bg-white px-4 py-2 has-[:checked]:border-navy has-[:checked]:bg-gold-soft">
      <input
        type="checkbox"
        name={nome}
        value="sim"
        defaultChecked={marcado}
        className="size-6 shrink-0 accent-navy"
      />
      <span>{children}</span>
    </label>
  );
}
