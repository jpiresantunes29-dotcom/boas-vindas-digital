import type { Papel } from "@/lib/equipe/tipos";

/** `curto` é o texto da barra de cima, quando o nome completo não cabe. */
export type ItemMenu = { href: string; rotulo: string; curto?: string };

// ---------------------------------------------------------------------------
// Páginas que aparecem no menu (☰) do topo
// ---------------------------------------------------------------------------

export const PAGINAS_PUBLICAS: ItemMenu[] = [
  { href: "/", rotulo: "Cadastro de visitante" },
  { href: "/membros", rotulo: "Cadastro de membro" },
  { href: "/sistemas", rotulo: "Nossos sistemas" },
  { href: "/privacidade", rotulo: "Aviso de privacidade" },
  { href: "/equipe/entrar", rotulo: "Área da equipe" },
];

export function paginasDaEquipe(papel: Papel): ItemMenu[] {
  if (papel === "visitador") {
    return [
      { href: "/equipe", rotulo: "Minhas visitas" },
      { href: "/equipe/visitas/nova", rotulo: "Marcar visita" },
      { href: "/equipe/agenda", rotulo: "Agenda" },
      { href: "/equipe/pessoas", rotulo: "Pessoas" },
      { href: "/sistemas", rotulo: "Nossos sistemas", curto: "Sistemas" },
      { href: "/sistemas", rotulo: "Nossos sistemas", curto: "Sistemas" },
    { href: "/equipe/minha-senha", rotulo: "Meu perfil" },
    ];
  }
  return [
    { href: "/equipe", rotulo: "Início" },
    { href: "/equipe/visitas/nova", rotulo: "Marcar visita" },
    { href: "/equipe/agenda", rotulo: "Agenda" },
    { href: "/equipe/pessoas", rotulo: "Pessoas" },
    { href: "/equipe/aniversarios", rotulo: "Aniversariantes", curto: "Aniversários" },
    { href: "/equipe/aniversarios/mensagens", rotulo: "Mensagens de aniversário", curto: "Mensagens" },
    { href: "/equipe/voluntarios", rotulo: "Equipe" },
    { href: "/sistemas", rotulo: "Nossos sistemas", curto: "Sistemas" },
    { href: "/equipe/minha-senha", rotulo: "Meu perfil" },
  ];
}
