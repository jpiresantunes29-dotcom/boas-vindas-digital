"use client";

import { salvarMeuPerfil } from "@/app/actions/equipe/perfil";
import { CamposPessoa } from "@/components/equipe/CamposPessoa";
import { ComoConheceu } from "@/components/equipe/FormularioMembro";
import { Mensagem, useEnvio } from "@/components/equipe/formularios";
import { Botao } from "@/components/ui/Botao";
import { Campo } from "@/components/ui/Campo";
import { classeTextarea } from "@/components/ui/estilos";
import type { Pessoa } from "@/lib/equipe/tipos";

/** Os mesmos dados do cadastro de membro, já preenchidos com a ficha da pessoa. */
export function FormularioMeuPerfil({ ficha }: { ficha: Partial<Pessoa> }) {
  const { estado, enviando, propsForm } = useEnvio(salvarMeuPerfil);
  const erros = estado.campos ?? {};
  return (
    <form {...propsForm} noValidate className="form-em-duas-colunas flex flex-col gap-5">
      <CamposPessoa pessoa={ficha} erros={estado.campos} propria obrigatorios />
      <ComoConheceu erros={erros} pessoa={ficha as Pick<Pessoa, "como_conheceu" | "como_conheceu_outro" | "convidado_por">} />
      <Campo id="pedido_oracao" rotulo="Pedido de oração (opcional)" erro={erros.pedido_oracao}>
        <textarea
          id="pedido_oracao"
          name="pedido_oracao"
          maxLength={1000}
          defaultValue={ficha.pedido_oracao ?? ""}
          className={classeTextarea}
        />
      </Campo>
      <Mensagem estado={estado} />
      <Botao type="submit" disabled={enviando}>
        {enviando ? "Salvando…" : "Salvar meus dados"}
      </Botao>
    </form>
  );
}
