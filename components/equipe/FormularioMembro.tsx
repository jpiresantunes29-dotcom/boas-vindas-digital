"use client";

import Link from "next/link";
import { cadastrarMembro } from "@/app/actions/membros";
import { CamposPessoa } from "@/components/equipe/CamposPessoa";
import { FotoNoFormulario } from "@/components/equipe/EscolherFoto";
import { Mensagem, useEnvio } from "@/components/equipe/formularios";
import { Botao } from "@/components/ui/Botao";

export function FormularioMembro() {
  const { estado, enviando, propsForm } = useEnvio(cadastrarMembro);
  if (estado.ok) return <Mensagem estado={estado} />;

  const erroPrivacidade = estado.campos?.aceitaPrivacidade;

  return (
    <form {...propsForm} noValidate className="flex flex-col gap-5">
      {/* Honeypot: invisível para pessoas, preenchido só por robôs. */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="verificacao-extra">Deixe este campo em branco</label>
        <input id="verificacao-extra" name="verificacao-extra" tabIndex={-1} autoComplete="off" />
      </div>

      <CamposPessoa erros={estado.campos} propria obrigatorios />
      <FotoNoFormulario erro={estado.campos?.foto} />

      <Caixa nome="receber_mensagens">
        Quero receber mensagens da igreja, como parabéns de aniversário
      </Caixa>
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

function Caixa({ nome, children }: { nome: string; children: React.ReactNode }) {
  return (
    <label className="flex min-h-[56px] items-center gap-3 rounded-xl border-2 border-navy/30 bg-white px-4 py-3 has-[:checked]:border-navy has-[:checked]:bg-gold-soft">
      <input type="checkbox" name={nome} value="sim" className="size-6 shrink-0 accent-navy" />
      <span>{children}</span>
    </label>
  );
}
