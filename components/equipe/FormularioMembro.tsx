"use client";

import Link from "next/link";
import { useState } from "react";
import { Campo } from "@/components/ui/Campo";
import { classeInput, classeTextarea } from "@/components/ui/estilos";
import {
  COMO_CONHECEU_OPCOES,
  COMO_CONHECEU_ROTULOS,
} from "@/lib/validacao/visitanteSchema";
import { OpcaoToggle } from "@/components/ui/OpcaoToggle";
import { cadastrarMembro } from "@/app/actions/membros";
import { CamposPessoa, Escolhas } from "@/components/equipe/CamposPessoa";
import { FotoNoFormulario } from "@/components/equipe/EscolherFoto";
import { Mensagem, useEnvio } from "@/components/equipe/formularios";
import { Botao } from "@/components/ui/Botao";
import type { Pessoa } from "@/lib/equipe/tipos";

export function FormularioMembro() {
  const { estado, enviando, propsForm } = useEnvio(cadastrarMembro);
  if (estado.ok) return <Mensagem estado={estado} />;

  const erroPrivacidade = estado.campos?.aceitaPrivacidade;
  const erros = estado.campos ?? {};

  return (
    <form {...propsForm} noValidate className="form-em-duas-colunas flex flex-col gap-5">
      {/* Honeypot: invisível para pessoas, preenchido só por robôs. */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="verificacao-extra">Deixe este campo em branco</label>
        <input id="verificacao-extra" name="verificacao-extra" tabIndex={-1} autoComplete="off" />
      </div>

      <CamposPessoa erros={estado.campos} propria obrigatorios />
      <ComoConheceu erros={erros} />
      <FotoNoFormulario erro={estado.campos?.foto} />

      <Campo id="pedido_oracao" rotulo="Pedido de oração (opcional)" erro={erros.pedido_oracao}>
        <textarea
          id="pedido_oracao"
          name="pedido_oracao"
          maxLength={1000}
          className={classeTextarea}
          placeholder="Abra seu coração — estaremos orando por você e sua família."
        />
      </Campo>
      <OpcaoToggle rotulo="Gostaria de receber uma visita" name="quer_visita" value="sim" />

      <p className="text-[1.125rem] leading-snug">
        A igreja vai falar com você pelo WhatsApp: para te dar os parabéns no aniversário, marcar uma
        visita, um café ou um discipulado, e cuidar de você.
      </p>
      <Caixa nome="aceitaPrivacidade">
        Li o{" "}
        <Link href="/privacidade" target="_blank" className="underline underline-offset-4">
          aviso de privacidade
        </Link>{" "}
        e concordo com o uso dos meus dados.
      </Caixa>
      {erroPrivacidade && (
        <p role="alert" className="text-base text-error">
          ⚠ {erroPrivacidade}
        </p>
      )}

      <Mensagem estado={estado} />
      <Botao type="submit" disabled={enviando}>
        {enviando ? "Enviando…" : "Enviar meu cadastro"}
      </Botao>
    </form>
  );
}

/** "Como conheceu a igreja?", com o campo de quem convidou ou de como foi. */
export function ComoConheceu({
  erros,
  pessoa,
}: {
  erros: Record<string, string>;
  pessoa?: Pick<Pessoa, "como_conheceu" | "como_conheceu_outro" | "convidado_por"> | null;
}) {
  const [resposta, setResposta] = useState<string | null>(pessoa?.como_conheceu ?? null);
  return (
    <>
      <Escolhas
        nome="como_conheceu"
        legenda="Como conheceu a igreja? (opcional)"
        opcoes={COMO_CONHECEU_OPCOES}
        rotulos={COMO_CONHECEU_ROTULOS}
        marcada={pessoa?.como_conheceu}
        aoEscolher={setResposta}
      />
      {resposta === "convite" && (
        <Campo id="convidado_por" rotulo="Nome e telefone de quem convidou" obrigatorio erro={erros.convidado_por}>
          <input
            id="convidado_por"
            name="convidado_por"
            defaultValue={pessoa?.convidado_por ?? ""}
            maxLength={160}
            className={classeInput}
            aria-invalid={Boolean(erros.convidado_por)}
          />
        </Campo>
      )}
      {resposta === "outro" && (
        <Campo
          id="como_conheceu_outro"
          rotulo="Conte como você conheceu a igreja"
          obrigatorio
          erro={erros.como_conheceu_outro}
        >
          <input
            id="como_conheceu_outro"
            name="como_conheceu_outro"
            defaultValue={pessoa?.como_conheceu_outro ?? ""}
            maxLength={200}
            className={classeInput}
            aria-invalid={Boolean(erros.como_conheceu_outro)}
          />
        </Campo>
      )}
    </>
  );
}

function Caixa({ nome, children }: { nome: string; children: React.ReactNode }) {
  return (
    <OpcaoToggle rotulo={children} name={nome} value="sim" />
  );
}
