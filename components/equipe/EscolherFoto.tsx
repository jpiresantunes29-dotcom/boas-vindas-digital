"use client";

import { useRef, useState, useTransition } from "react";
import type { Estado } from "@/app/actions/equipe/estado";
import { Iniciais } from "@/components/equipe/fichas";
import type { Pessoa } from "@/lib/equipe/tipos";

// ---------------------------------------------------------------------------
// Reduzir a foto no celular, antes de enviar
// ---------------------------------------------------------------------------

/** Lado da foto guardada, em pixels: nítida no círculo e leve (~50 KB). */
const LADO = 480;

/** Corta no centro em quadrado, reduz e devolve um JPEG. */
async function prepararFoto(arquivo: File): Promise<File> {
  const imagem = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
  const menor = Math.min(imagem.width, imagem.height);
  const tela = document.createElement("canvas");
  tela.width = LADO;
  tela.height = LADO;
  tela
    .getContext("2d")!
    .drawImage(imagem, (imagem.width - menor) / 2, (imagem.height - menor) / 2, menor, menor, 0, 0, LADO, LADO);
  imagem.close();
  const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, "image/jpeg", 0.85));
  if (!blob) throw new Error("Não deu para preparar a foto.");
  return new File([blob], "foto.jpg", { type: "image/jpeg" });
}

function IconeCamera({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
      <path d="M4 8h3l1.5-2h7L17 8h3v11H4z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

const classeLink =
  "min-h-[44px] rounded-lg px-1 text-left font-semibold text-navy underline underline-offset-4 " +
  "focus:outline-none focus-visible:ring-4 focus-visible:ring-gold/60 disabled:opacity-50";

// ---------------------------------------------------------------------------
// Na ficha ou no perfil: troca na hora
// ---------------------------------------------------------------------------

export function FotoDaFicha({
  pessoa,
  foto,
  podeTrocar,
  acao,
  ocultos = {},
}: {
  pessoa: Pick<Pessoa, "nome" | "tipo">;
  foto: string | null;
  podeTrocar: boolean;
  /** Ação do servidor que guarda (com `foto`) ou apaga (sem `foto`). */
  acao: (anterior: Estado, formulario: FormData) => Promise<Estado>;
  ocultos?: Record<string, string>;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  const [aviso, setAviso] = useState("");
  const [enviando, iniciar] = useTransition();

  function enviar(arquivo: File | null) {
    setAviso("");
    iniciar(async () => {
      try {
        const formulario = new FormData();
        for (const [nome, valor] of Object.entries(ocultos)) formulario.set(nome, valor);
        if (arquivo) formulario.set("foto", await prepararFoto(arquivo));
        const resposta = await acao({}, formulario);
        setAviso(resposta.erro ?? "");
      } catch {
        setAviso("Não deu para usar esta foto. Tente outra.");
      }
    });
  }

  return (
    <div className="flex w-28 shrink-0 flex-col items-center gap-1">
      {podeTrocar ? (
        <button
          type="button"
          // O link de texto logo abaixo faz o mesmo; este é o atalho de quem toca na foto.
          aria-hidden="true"
          tabIndex={-1}
          disabled={enviando}
          onClick={() => entrada.current?.click()}
          className="relative rounded-full focus:outline-none focus-visible:ring-4 focus-visible:ring-gold/60 disabled:opacity-60"
        >
          <Iniciais pessoa={pessoa} foto={foto} grande />
          <span
            aria-hidden="true"
            className="absolute right-0 bottom-0 flex size-9 items-center justify-center rounded-full border-2 border-white bg-navy text-white"
          >
            <IconeCamera className="size-5" />
          </span>
        </button>
      ) : (
        <Iniciais pessoa={pessoa} foto={foto} grande />
      )}
      {podeTrocar && (
        <>
          <input
            ref={entrada}
            type="file"
            accept="image/*"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              const arquivo = e.target.files?.[0];
              e.target.value = "";
              if (arquivo) enviar(arquivo);
            }}
          />
          <button
            type="button"
            className={`${classeLink} text-base whitespace-nowrap`}
            disabled={enviando}
            onClick={() => entrada.current?.click()}
          >
            {enviando ? "Enviando…" : foto ? "Trocar foto" : "Pôr foto"}
          </button>
          {foto && !enviando && (
            <button
              type="button"
              className={`${classeLink} min-h-[36px] text-sm whitespace-nowrap text-error`}
              onClick={() => enviar(null)}
            >
              Tirar foto
            </button>
          )}
          {aviso && (
            <p role="alert" className="text-center text-base text-error">
              {aviso}
            </p>
          )}
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Num formulário (cadastro de membro): vai junto com o envio
// ---------------------------------------------------------------------------

export function FotoNoFormulario({ erro }: { erro?: string }) {
  const escolher = useRef<HTMLInputElement>(null);
  const enviar = useRef<HTMLInputElement>(null);
  const [previa, setPrevia] = useState<string | null>(null);
  const [aviso, setAviso] = useState("");

  async function aoEscolher(arquivo: File | undefined) {
    setAviso("");
    if (!arquivo) return;
    try {
      const pronta = await prepararFoto(arquivo);
      const lista = new DataTransfer();
      lista.items.add(pronta);
      enviar.current!.files = lista.files;
      setPrevia(URL.createObjectURL(pronta));
    } catch {
      setAviso("Não deu para usar esta foto. Tente outra.");
    }
  }

  function tirar() {
    enviar.current!.value = "";
    setPrevia(null);
  }

  return (
    <div className="flex items-center gap-4 rounded-xl border-2 border-navy/15 bg-white p-4">
      {previa ? (
        // eslint-disable-next-line @next/next/no-img-element -- prévia local, antes de enviar
        <img src={previa} alt="" className="size-20 shrink-0 rounded-full object-cover" />
      ) : (
        <span aria-hidden="true" className="flex size-20 shrink-0 items-center justify-center rounded-full bg-cream-2 text-navy/50">
          <IconeCamera className="size-9" />
        </span>
      )}
      <div className="flex flex-col items-start">
        <p className="font-medium">Sua foto (opcional)</p>
        <input
          ref={escolher}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => aoEscolher(e.target.files?.[0])}
        />
        <input ref={enviar} type="file" name="foto" className="hidden" tabIndex={-1} aria-hidden="true" />
        <button type="button" className={classeLink} onClick={() => escolher.current?.click()}>
          {previa ? "Trocar foto" : "Escolher foto"}
        </button>
        {previa && (
          <button type="button" className={`${classeLink} text-base text-error`} onClick={tirar}>
            Tirar foto
          </button>
        )}
        {(aviso || erro) && (
          <p role="alert" className="text-base text-error">
            {aviso || erro}
          </p>
        )}
      </div>
    </div>
  );
}
