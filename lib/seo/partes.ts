import type { Metadata } from "next";
import { IGREJA } from "@/lib/config/igreja";

// ---------------------------------------------------------------------------
// Cada parte do sistema com seu próprio cartão de link (WhatsApp, Google…)
// ---------------------------------------------------------------------------

type Parte = {
  /** Título curto; a aba mostra "<título> | Aliança Cristã Curitiba". */
  titulo: string;
  /** Frase que aparece embaixo do título no cartão do link. */
  descricao: string;
  /** Endereço de entrada desta parte. */
  caminho: string;
  /** Imagem 1200x630 em /public. */
  imagem: string;
  /** Só o formulário de visitantes aparece no Google. */
  indexar: boolean;
};

export function metadadosDaParte({ titulo, descricao, caminho, imagem, indexar }: Parte): Metadata {
  const tituloCompleto = `${titulo} | ${IGREJA.nome}`;
  return {
    title: titulo,
    description: descricao,
    ...(indexar && { alternates: { canonical: caminho } }),
    robots: indexar ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      url: caminho,
      siteName: IGREJA.nome,
      title: tituloCompleto,
      description: descricao,
      images: [{ url: imagem, width: 1200, height: 630, alt: `${IGREJA.nome} — ${titulo}` }],
    },
    twitter: { card: "summary_large_image", title: tituloCompleto, description: descricao, images: [imagem] },
  };
}

export const PARTE_MEMBROS = metadadosDaParte({
  titulo: "Cadastro de membros",
  descricao: `Membro da ${IGREJA.nome}? Atualize seu contato e sua data de nascimento em 1 minuto.`,
  caminho: "/membros",
  imagem: "/og-membros.png",
  indexar: false,
});

export const PARTE_EQUIPE = metadadosDaParte({
  titulo: "Equipe de visitas",
  descricao: "Área da equipe de visitas: agenda, fichas, avisos e aniversários. Entre com seu celular e sua senha.",
  caminho: "/equipe/entrar",
  imagem: "/og-equipe.png",
  indexar: false,
});
