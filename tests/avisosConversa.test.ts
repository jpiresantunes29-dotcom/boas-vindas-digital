import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/equipe/visitas", () => ({ listarEquipe: async () => [] }));
vi.mock("@/lib/notificacao/filaWhatsApp", () => ({ enviarOuGuardar: vi.fn() }));
import { comLink, quando, TEXTOS_RESPONSAVEIS, textoDoAviso, textoRespostaDoPedido } from "@/lib/equipe/avisos";
import type { VisitaCompleta } from "@/lib/equipe/tipos";

const VISITA = {
  id: "v1",
  data: "2026-12-18",
  hora: "19:30:00",
  endereco: "Rua Exemplo, 100, Centro",
  pessoa: { nome: "Maria da Silva" },
  equipe: [
    { equipe_id: "a", nome: "João Pedro" },
    { equipe_id: "b", nome: "Ana Souza" },
    { equipe_id: "c", nome: "Carlos Lima" },
  ],
} as unknown as VisitaCompleta;

describe("avisos em forma de conversa", () => {
  it("diz o dia com o artigo certo", () => {
    expect(quando(VISITA)).toBe("na sexta-feira, 18 de dezembro, às 19h30");
    expect(quando({ data: "2026-12-19", hora: "10:00" })).toMatch(/^no sábado/);
  });

  it("avisa a visita marcada conversando, sem 'Quem:' e 'Onde:'", () => {
    const texto = textoDoAviso("marcada", VISITA, VISITA.equipe[0]);
    expect(texto).toMatch(/^Oi, João! 👋/);
    expect(texto).toContain("Vamos visitar *Maria da Silva* na sexta-feira, 18 de dezembro, às 19h30, no endereço Rua Exemplo, 100, Centro.");
    expect(texto).toContain("Você vai junto com Ana Souza e Carlos Lima.");
    expect(texto).toContain("/equipe/visitas/v1");
    expect(texto).not.toMatch(/\*(Quem|Quando|Onde|Vai com):\*/);
  });

  it("cancelada e retirado não mandam endereço nem link", () => {
    for (const motivo of ["cancelada", "retirado"] as const) {
      const texto = textoDoAviso(motivo, VISITA, VISITA.equipe[0]);
      expect(texto).toContain("Obrigado pela disponibilidade");
      expect(texto).not.toContain("Rua Exemplo");
      expect(texto).not.toContain("/equipe/visitas/");
    }
  });

  it("cumprimenta o responsável pelo nome e termina no link", () => {
    const texto = comLink(TEXTOS_RESPONSAVEIS.naoPodeIr("Ana Souza", VISITA), "/equipe/visitas/v1", "Marcelo Souza");
    expect(texto).toMatch(/^Oi, Marcelo! 👋\n\nAna Souza avisou que não vai conseguir ir/);
    expect(texto).toMatch(/\/equipe\/visitas\/v1$/);
  });

  it("responde o pedido de mudança pelo nome de quem pediu", () => {
    expect(textoRespostaDoPedido("aprovado", VISITA, "Ana Souza")).toMatch(/^Oi, Ana! 👋[\s\S]*\*aprovado\*/);
    expect(textoRespostaDoPedido("recusado", VISITA, "Ana Souza")).toContain("não pôde ser aceito desta vez");
  });
});
