import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Aliança Cristã Curitiba — Cadastro de Visitantes",
    short_name: "Aliança Cristã",
    description: "Cadastro digital de visitantes da Aliança Cristã Curitiba.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0c183c",
    lang: "pt-BR",
    icons: [{ src: "/icon.png", sizes: "512x512", type: "image/png" }],
  };
}
