import type { Papel } from "@/lib/equipe/tipos";

/**
 * `curto` é o texto da barra de cima, quando o nome completo não cabe.
 * `detalhe` aparece embaixo do nome, no menu (☰), dizendo o que tem dentro.
 * `inclui` são os outros endereços que fazem parte do mesmo item (as abas dele).
 */
export type ItemMenu = {
  href: string;
  rotulo: string;
  curto?: string;
  detalhe?: string;
  inclui?: string[];
  /** Bolinha vermelha: algo para resolver nesta página (como o cadastro incompleto). */
  pendente?: boolean;
};

// ---------------------------------------------------------------------------
// Páginas que aparecem no menu (☰) do topo
// ---------------------------------------------------------------------------

export const PAGINAS_PUBLICAS: ItemMenu[] = [
  { href: "/", rotulo: "Cadastro de visitante" },
  { href: "/membros", rotulo: "Cadastro de membro" },
  { href: "/privacidade", rotulo: "Aviso de privacidade" },
  { href: "/equipe/entrar", rotulo: "Área da equipe" },
];

/**
 * Poucos itens na barra para não confundir: o resto fica nas abas de cada área
 * (Visitas, Pessoas, Mensagens) e no botão com o nome da pessoa.
 */
export function paginasDaEquipe(papel: Papel): ItemMenu[] {
  if (papel === "visitador") {
    return [
      { href: "/equipe", rotulo: "Minhas visitas", inclui: ["/equipe/visitas"] },
      { href: "/equipe/agenda", rotulo: "Agenda" },
      { href: "/equipe/pessoas", rotulo: "Pessoas" },
    ];
  }
  return [
    { href: "/equipe", rotulo: "Início" },
    {
      href: "/equipe/agenda",
      rotulo: "Visitas",
      detalhe: "Agenda, pedir visita e casais",
      inclui: ["/equipe/visitas", "/equipe/casais"],
    },
    {
      href: "/equipe/pessoas",
      rotulo: "Pessoas",
      detalhe: "Membros, visitantes e equipe",
      inclui: ["/equipe/voluntarios"],
    },
    {
      href: "/equipe/aniversarios",
      rotulo: "Mensagens",
      detalhe: "Aniversários e convites de culto",
      inclui: ["/equipe/convites"],
    },
  ];
}

/** Ficam no botão com o nome da pessoa, no canto direito. */
export const PAGINAS_DA_CONTA: ItemMenu[] = [
  { href: "/equipe/minha-senha", rotulo: "Meu perfil" },
  { href: "/sistemas", rotulo: "Nossos sistemas" },
];
