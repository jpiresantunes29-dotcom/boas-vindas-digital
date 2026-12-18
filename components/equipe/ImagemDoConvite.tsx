"use client";

import { useRef, useState, useTransition } from "react";
import { guardarImagemDoConvite } from "@/app/actions/equipe/convites";

// ---------------------------------------------------------------------------
// Reduzir a imagem no celular, antes de enviar
// ---------------------------------------------------------------------------

/** Lado maior da imagem: nítida no WhatsApp e leve para enviar a muitas pessoas. */
const LADO_MAIOR = 1280;
const LIMITE_BYTES = 850 * 1024;

async function prepararImagem(arquivo: File): Promise<File> {
  const imagem = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
  const escala = Math.min(1, LADO_MAIOR / Math.max(imagem.width, imagem.height));
  const tela = document.createElement("canvas");
  tela.width = Math.round(imagem.width * escala);
  tela.height = Math.round(imagem.height * escala);
  const contexto = tela.getContext("2d")!;
  // Fundo branco: PNG com partes transparentes não fica preto no JPEG.
  contexto.fillStyle = "#fff";
  contexto.fillRect(0, 0, tela.width, tela.height);
  contexto.drawImage(imagem, 0, 0, tela.width, tela.height);
  imagem.close();
  for (const qualidade of [0.88, 0.78, 0.65]) {
    const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, "image/jpeg", qualidade));
    if (blob && blob.size <= LIMITE_BYTES) return new File([blob], "convite.jpg", { type: "image/jpeg" });
  }
  throw new Error("Imagem grande demais.");
}

// ---------------------------------------------------------------------------
// Imagem padrão ou da semana: mostra, troca e tira
// ---------------------------------------------------------------------------

export function ImagemDoConvite({
  cultoId,
  para,
  titulo,
  explicacao,
  imagem,
}: {
  cultoId: string;
  para: "padrao" | "dia";
  titulo: string;
  explicacao: string;
  imagem: { id: string; url: string } | null;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  const [aviso, setAviso] = useState<{ erro?: string; ok?: string }>({});
  const [enviando, iniciar] = useTransition();

  function enviar(arquivo: File | null) {
    setAviso({});
    iniciar(async () => {
      try {
        const formulario = new FormData();
        formulario.set("cultoId", cultoId);
        formulario.set("para", para);
        if (arquivo) formulario.set("imagem", await prepararImagem(arquivo));
        else if (imagem) formulario.set("imagemId", imagem.id);
        setAviso(await guardarImagemDoConvite({}, formulario));
      } catch {
        setAviso({ erro: "Não deu para usar esta imagem. Tente outra." });
      }
    });
  }

  return (
    <div className="cartao flex flex-col gap-3 rounded-md border-2 border-border bg-white p-4">
      <p className="font-semibold">{titulo}</p>
      <p className="text-base text-ink-muted">{explicacao}</p>
      {imagem ? (
        // eslint-disable-next-line @next/next/no-img-element -- imagem protegida por login, servida pelo próprio site
        <img src={imagem.url} alt={titulo} className="max-h-80 w-full rounded-md object-contain" />
      ) : (
        <p className="rounded-md border-2 border-dashed border-field p-6 text-center text-ink-muted">Nenhuma imagem</p>
      )}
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
        disabled={enviando}
        onClick={() => entrada.current?.click()}
        className="inline-flex min-h-[56px] items-center justify-center rounded-full border-2 border-ink bg-white px-6 text-base font-semibold tracking-[0.1em] text-ink uppercase hover:bg-ink hover:text-white focus:outline-none focus-visible:ring-4 focus-visible:ring-accent disabled:cursor-wait"
      >
        {enviando ? "Enviando…" : imagem ? "Trocar imagem" : "Anexar imagem"}
      </button>
      {imagem && !enviando && (
        <button type="button" onClick={() => enviar(null)} className="self-start text-base text-error underline underline-offset-4">
          Tirar imagem
        </button>
      )}
      {aviso.erro && (
        <p role="alert" className="text-error">
          {aviso.erro}
        </p>
      )}
      {aviso.ok && <p role="status">{aviso.ok}</p>}
    </div>
  );
}
