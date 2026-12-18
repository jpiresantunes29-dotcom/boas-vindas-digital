import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/equipe/banco", () => ({
  banco: () => ({
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { valor: "segredo-de-teste" }, error: null }) }) }),
    }),
  }),
  dados: (r: { data: unknown }) => r.data,
  idValido: (id: string) => /^[0-9a-f-]{36}$/.test(id),
}));

import { montarCasais, visitadoresConvidados } from "@/lib/equipe/casais";
import { assinar, assinaturaValida, linkPessoal } from "@/lib/equipe/links";
import { momentosDevidos, montarConvite, proximoDiaDoCulto, type Culto } from "@/lib/equipe/textosCultos";
import { fichaDaVisita, quandoFalado, textoCasalFicou, textoJaTemCasal, textoNovoPedido } from "@/lib/equipe/textosPedidos";
import { nomeDoCasal, type MembroEquipe, type Pessoa } from "@/lib/equipe/tipos";

const CULTO: Culto = {
  id: "quarta",
  nome: "Culto TOPP",
  dia_semana: 3,
  horario: "20:00:00",
  texto_convite: "Oi, {nome}! Hoje tem {culto}, às {horario}.",
  texto_lembrete: "{nome}, o {culto} começa às {horario}!",
  horas_antes: 3,
  para_membros: true,
  para_visitantes: true,
  ativo: true,
};

describe("convites de culto", () => {
  it("acha o próximo dia do culto, contando hoje", () => {
    expect(proximoDiaDoCulto(CULTO, "2026-12-16")).toBe("2026-12-16"); // quarta
    expect(proximoDiaDoCulto(CULTO, "2026-12-17")).toBe("2026-12-23");
    expect(proximoDiaDoCulto({ dia_semana: 0 }, "2026-12-17")).toBe("2026-12-20"); // domingo
  });

  it("manda o convite de manhã e o lembrete 3 horas antes, e nada depois que começa", () => {
    const hora = (h: number, m = 0) => h * 60 + m;
    expect(momentosDevidos(CULTO, 3, hora(7, 45))).toEqual([]);
    expect(momentosDevidos(CULTO, 3, hora(8))).toEqual(["convite"]);
    expect(momentosDevidos(CULTO, 3, hora(16, 59))).toEqual(["convite"]);
    expect(momentosDevidos(CULTO, 3, hora(17))).toEqual(["lembrete"]);
    expect(momentosDevidos(CULTO, 3, hora(20))).toEqual([]);
    expect(momentosDevidos(CULTO, 4, hora(9))).toEqual([]);
    expect(momentosDevidos({ ...CULTO, ativo: false }, 3, hora(9))).toEqual([]);
  });

  it("troca {nome}, {culto} e {horario}", () => {
    expect(montarConvite(CULTO, "convite", "Dona Célia Ramos")).toBe("Oi, Dona Célia! Hoje tem Culto TOPP, às 20h.");
    expect(montarConvite(CULTO, "lembrete", "João Pedro")).toBe("João, o Culto TOPP começa às 20h!");
  });
});

// ---------------------------------------------------------------------------

const membro = (id: string, nome: string, ativo = true): MembroEquipe => ({
  id,
  nome,
  celular: `4199999${id.padStart(4, "0")}`,
  papel: "visitador",
  ativo,
  criador: false,
  cargo: null,
  foto_em: null,
  pessoa_id: null,
  precisa_ficha: true,
});

describe("casais", () => {
  const equipe = [membro("1", "João Silva"), membro("2", "Ana Silva"), membro("3", "Paulo Souza"), membro("4", "Rita Souza", false)];
  const casais = montarCasais(
    [
      { id: "c1", ele_id: "1", ela_id: "2", ativo: true, created_at: "" },
      { id: "c2", ele_id: "3", ela_id: "4", ativo: true, created_at: "" },
      { id: "c3", ele_id: "9", ela_id: "8", ativo: true, created_at: "" },
    ],
    equipe
  );

  it("monta só casais com as duas pessoas na equipe", () => {
    expect(casais.map(nomeDoCasal)).toEqual(["João & Ana", "Paulo & Rita"]);
  });

  it("convida os dois de cada casal ativo, menos quem está sem acesso e o casal que desistiu", () => {
    expect(visitadoresConvidados(casais).map((m) => m.nome)).toEqual(["João Silva", "Ana Silva", "Paulo Souza"]);
    expect(visitadoresConvidados(casais, "c1").map((m) => m.nome)).toEqual(["Paulo Souza"]);
  });
});

// ---------------------------------------------------------------------------

const VISITA = {
  data: null,
  hora: null,
  endereco: "Rua Exemplo, 100, Centro",
  observacao: "Prefere à tarde.",
  pessoa: {
    nome: "Maria da Silva",
    tipo: "visitante",
    celular: "41999990000",
    data_nascimento: "1960-05-20",
    pedido_oracao: "Pela família.",
  } as Pessoa,
};

describe("mensagens dos pedidos de visita", () => {
  it("manda a ficha completa em lista para os casais, com o link de Nós vamos", () => {
    const texto = textoNovoPedido(VISITA, "João Silva", "https://site/visita/x", "2026-12-17");
    expect(texto).toMatch(/^Oi, João! 👋/);
    for (const trecho of [
      "*Nome:* Maria da Silva",
      "*Celular:* (41) 99999-0000",
      "*Idade:* 66 anos",
      "*Endereço:* Rua Exemplo, 100, Centro",
      "*Pedido de oração:*\nPela família.",
      "*Recado:* Prefere à tarde.",
      "*Nós vamos*",
      "https://site/visita/x",
    ]) {
      expect(texto).toContain(trecho);
    }
  });

  it("avisa os outros casais sem dizer quem ficou com a visita", () => {
    const texto = textoJaTemCasal(VISITA, "Paulo Souza");
    expect(texto).toContain("já tem visitadores");
    expect(texto).not.toMatch(/João|Ana/);
  });

  it("explica ao casal que ficou como falar com a pessoa e marcar o dia", () => {
    const texto = textoCasalFicou(VISITA, "Ana", "https://site/visita/y", "2026-12-17");
    expect(texto).toContain("Vocês ficaram com a visita");
    expect(texto).toContain("https://wa.me/5541999990000");
    expect(texto).toContain("marque o dia e a hora aqui:\nhttps://site/visita/y");
  });

  it("diz o dia com o artigo certo", () => {
    expect(quandoFalado("2026-12-18", "19:30:00")).toBe("na sexta-feira, 18 de dezembro, às 19h30");
    expect(quandoFalado("2026-12-20", "10:00")).toMatch(/^no domingo/);
  });

  it("deixa de fora da ficha o que não foi preenchido", () => {
    const ficha = fichaDaVisita({ ...VISITA, observacao: null, pessoa: { ...VISITA.pessoa, pedido_oracao: null } }, "2026-12-17");
    expect(ficha).not.toContain("Pedido de oração");
    expect(ficha).not.toContain("Recado");
  });
});

// ---------------------------------------------------------------------------

describe("link pessoal do WhatsApp", () => {
  const visitaId = "3f1c2b1a-9d4e-4c6b-8a2f-1b2c3d4e5f60";
  const equipeId = "7a1c2b1a-9d4e-4c6b-8a2f-1b2c3d4e5f61";

  it("só vale para a mesma visita e a mesma pessoa", async () => {
    const assinatura = await assinar(visitaId, equipeId);
    expect(await assinaturaValida(visitaId, equipeId, assinatura)).toBe(true);
    expect(await assinaturaValida(visitaId, equipeId, assinatura.replace(/.$/, "x"))).toBe(false);
    expect(await assinaturaValida(equipeId, visitaId, assinatura)).toBe(false);
    expect(await assinaturaValida("nao-e-id", equipeId, assinatura)).toBe(false);
    expect(await linkPessoal(visitaId, equipeId)).toMatch(new RegExp(`/visita/${visitaId}/${equipeId}/${assinatura}$`));
  });
});
