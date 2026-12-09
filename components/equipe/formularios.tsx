"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  type FormEvent,
  type ReactNode,
} from "react";
import type { Estado } from "@/app/actions/equipe/estado";
import { Botao } from "@/components/ui/Botao";
import type { VarianteBotao } from "@/components/ui/estilos";
import { linkWhatsApp } from "@/lib/config/igreja";
import { primeiroNome } from "@/lib/equipe/tipos";

export type Acao = (anterior: Estado, formulario: FormData) => Promise<Estado>;

/**
 * Envia sem deixar o React limpar o formulário depois: num erro, o que a
 * pessoa digitou continua na tela.
 */
export function useEnvio(acao: Acao) {
  const [estado, enviar, enviando] = useActionState(acao, {});
  const ref = useRef<HTMLFormElement>(null);

  // Num formulário comprido o aviso ficaria fora da tela, e a pessoa acharia que nada aconteceu.
  useEffect(() => {
    if (!estado.erro) return;
    const alvo = ref.current?.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]');
    alvo?.scrollIntoView?.({ block: "center" });
    if (alvo?.matches("input, select, textarea")) alvo.focus({ preventScroll: true });
  }, [estado]);
  const aoEnviar = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const submetente = (evento.nativeEvent as SubmitEvent).submitter;
    const formulario = new FormData(evento.currentTarget, submetente);
    startTransition(() => enviar(formulario));
  };
  return { estado, enviando, propsForm: { ref, action: enviar, onSubmit: aoEnviar } };
}

export function Mensagem({ estado }: { estado: Estado }) {
  return (
    <>
      {estado.erro && (
        <p role="alert" className="rounded-xl border-2 border-error bg-error-soft px-4 py-3 text-error">
          {estado.erro}
        </p>
      )}
      {estado.ok && (
        <p role="status" className="rounded-xl border-2 border-navy bg-gold-soft px-4 py-3 text-navy">
          {estado.ok}
        </p>
      )}
      {estado.acesso && <AcessoNovo {...estado.acesso} />}
    </>
  );
}

function AcessoNovo({ nome, celular, senha }: NonNullable<Estado["acesso"]>) {
  const texto = `Olá, ${primeiroNome(nome)}! Seu acesso à área da equipe de visitas:\n${window.location.origin}/equipe\nCelular: ${celular}\nSenha: ${senha}`;
  return (
    <div className="flex flex-col gap-3 rounded-xl border-2 border-navy bg-white p-4">
      <p>
        Senha de <strong>{nome}</strong>: <strong className="text-2xl tracking-widest">{senha}</strong>
      </p>
      <p className="text-base">Ela aparece só agora. Envie para a pessoa.</p>
      <a
        className="underline underline-offset-4"
        href={`${linkWhatsApp(`55${celular}`)}?text=${encodeURIComponent(texto)}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        Enviar pelo meu WhatsApp
      </a>
    </div>
  );
}

type FormularioAcaoProps = {
  acao: Acao;
  botao: string;
  variante?: VarianteBotao;
  /** Valores enviados junto, sem aparecer na tela. */
  ocultos?: Record<string, string>;
  children?: ReactNode;
};

export function FormularioAcao({ acao, botao, variante, ocultos, children }: FormularioAcaoProps) {
  const { estado, enviando, propsForm } = useEnvio(acao);
  return (
    <form {...propsForm} className="flex flex-col gap-3">
      {Object.entries(ocultos ?? {}).map(([nome, valor]) => (
        <input key={nome} type="hidden" name={nome} value={valor} />
      ))}
      {children}
      <Mensagem estado={estado} />
      <Botao type="submit" variante={variante} disabled={enviando}>
        {enviando ? "Aguarde…" : botao}
      </Botao>
    </form>
  );
}
