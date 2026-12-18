// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IGREJA } from "@/lib/config/igreja";
import { visitanteSchema, type VisitanteInput } from "@/lib/validacao/visitanteSchema";

// "server-only" lança fora do bundle de servidor do Next; nos testes, vira no-op.
vi.mock("server-only", () => ({}));

import {
  enviarMensagemWhatsApp,
  formatarNumeroParaEvolution,
  lerNumerosResponsaveis,
  montarMensagemMembro,
  montarMensagemResponsavel,
  montarMensagemResponsavelMembro,
} from "@/lib/notificacao/enviarWhatsApp";
import { notificarResponsavel, notificarVisitante } from "@/lib/notificacao/filaWhatsApp";

const VISITANTE: VisitanteInput = {
  nome: "Maria da Silva",
  celular: "(41) 99747-9889",
  email: "maria@exemplo.com",
  sexo: "feminino",
  estadoCivil: "casado",
  dataNascimento: "1990-05-20",
  cep: "81000-000",
  endereco: "Rua das Flores",
  numero: "100",
  complemento: "Apto 12",
  tipoMoradia: "apartamento",
  bairro: "CIC",
  cidade: "Curitiba",
  comoConheceu: "convite",
  convidadoPor: "João (41) 98888-7777",
  outraIgreja: "Nenhuma",
  desejaSeUnir: true,
  desejaReceberVisita: true,
  pedidoOracao: "Pela saúde da minha mãe.",
  aceitaPrivacidade: true,
  empresa: "",
};

function visitante(sobrescrever: Partial<VisitanteInput> = {}) {
  return visitanteSchema.parse({ ...VISITANTE, ...sobrescrever });
}

const fetchMock = vi.fn<typeof fetch>();

function ultimaChamada() {
  const [url, init] = fetchMock.mock.calls.at(-1)!;
  return {
    url: String(url),
    init: init!,
    headers: init!.headers as Record<string, string>,
    corpo: JSON.parse(String(init!.body)) as { number: string; text: string },
  };
}

beforeEach(() => {
  vi.stubEnv("EVOLUTION_API_URL", "https://evolution.exemplo.com/");
  vi.stubEnv("EVOLUTION_API_KEY", "chave-secreta");
  vi.stubEnv("EVOLUTION_INSTANCE", "igreja");
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(
    new Response(JSON.stringify({ key: { id: "ABC" } }), { status: 201 })
  );
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("formatarNumeroParaEvolution", () => {
  it("prefixa o DDI 55 em número com DDD 41 (10 ou 11 dígitos)", () => {
    expect(formatarNumeroParaEvolution("(41) 99747-9889")).toBe("5541997479889");
    expect(formatarNumeroParaEvolution("41 3333-4444")).toBe("554133334444");
  });

  it("prefixa o DDI 55 em celular de DDD 55 (RS) — não confunde DDD com DDI", () => {
    expect(formatarNumeroParaEvolution("55999998888")).toBe("5555999998888");
    expect(formatarNumeroParaEvolution("(55) 3222-1111")).toBe("555532221111");
  });

  it("mantém número que já vem com DDI 55 (12 ou 13 dígitos)", () => {
    expect(formatarNumeroParaEvolution("+55 41 99747-9889")).toBe("5541997479889");
    expect(formatarNumeroParaEvolution("+55 55 99999-8888")).toBe("5555999998888");
    expect(formatarNumeroParaEvolution("554133334444")).toBe("554133334444");
  });
});

describe("lerNumerosResponsaveis", () => {
  it("aceita um único número", () => {
    expect(lerNumerosResponsaveis("5541997479889")).toEqual(["5541997479889"]);
  });

  it("aceita vários números separados por vírgula ou ponto e vírgula, com máscara", () => {
    expect(lerNumerosResponsaveis("(41) 99747-9889, 5547988455100; +55 41 99999-1111")).toEqual([
      "5541997479889",
      "5547988455100",
      "5541999991111",
    ]);
  });

  it("descarta itens vazios e números repetidos", () => {
    expect(lerNumerosResponsaveis("5541997479889,, 41997479889 ,")).toEqual(["5541997479889"]);
  });

  it("devolve lista vazia quando a variável está vazia ou ausente", () => {
    expect(lerNumerosResponsaveis("")).toEqual([]);
    expect(lerNumerosResponsaveis("  ")).toEqual([]);
    expect(lerNumerosResponsaveis(undefined)).toEqual([]);
  });
});

describe("enviarMensagemWhatsApp", () => {
  it("autentica com o header apikey (e não com Authorization: Bearer)", async () => {
    const resultado = await enviarMensagemWhatsApp("41997479889", "Olá");

    expect(resultado).toEqual({ sucesso: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const { url, init, headers } = ultimaChamada();
    expect(url).toBe("https://evolution.exemplo.com/message/sendText/igreja");
    expect(init.method).toBe("POST");
    expect(headers.apikey).toBe("chave-secreta");
    expect(headers).not.toHaveProperty("Authorization");
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("envia número de DDD 41 formatado com DDI", async () => {
    await enviarMensagemWhatsApp("(41) 99747-9889", "Olá");
    expect(ultimaChamada().corpo).toEqual({ number: "5541997479889", text: "Olá" });
  });

  it("envia número de DDD 55 formatado com DDI", async () => {
    await enviarMensagemWhatsApp("55999998888", "Olá");
    expect(ultimaChamada().corpo.number).toBe("5555999998888");
  });

  it("não chama a API quando as variáveis de ambiente não estão definidas", async () => {
    vi.stubEnv("EVOLUTION_API_KEY", "");

    const resultado = await enviarMensagemWhatsApp("41997479889", "Olá");

    expect(fetchMock).not.toHaveBeenCalled();
    expect(resultado.sucesso).toBe(false);
  });

  it("devolve sucesso: false sem lançar quando a API responde com erro HTTP", async () => {
    fetchMock.mockResolvedValue(
      new Response('{"message":"5541997479889 não existe no WhatsApp"}', { status: 400 })
    );

    const resultado = await enviarMensagemWhatsApp("41997479889", "Olá");

    expect(resultado).toEqual({ sucesso: false, erro: "HTTP 400", temporario: false });
    expect(console.error).toHaveBeenCalled();
    // O telefone ecoado pela API não vai para o log.
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("997479889");
  });

  it("devolve sucesso: false sem lançar quando a rede falha", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));

    const resultado = await enviarMensagemWhatsApp("41997479889", "Olá");

    expect(resultado).toEqual({ sucesso: false, erro: "fetch failed", temporario: true });
  });

  it("não grava o telefone de destino no log de sucesso", async () => {
    await enviarMensagemWhatsApp("41997479889", "Olá");

    const logs = JSON.stringify([
      vi.mocked(console.log).mock.calls,
      vi.mocked(console.warn).mock.calls,
      vi.mocked(console.error).mock.calls,
    ]);
    expect(logs).not.toContain("997479889");
  });
});

describe("mensagens", () => {
  it("cumprimenta o visitante pelo primeiro nome e usa o nome da igreja", async () => {
    await notificarVisitante("Maria da Silva", "41997479889");

    const { corpo } = ultimaChamada();
    expect(corpo.number).toBe("5541997479889");
    expect(corpo.text).toContain("Oi, Maria!");
    expect(corpo.text).toContain(IGREJA.nome);
  });

  it("usa o fuso da igreja na data/hora do aviso ao responsável, não o do servidor", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    // 01:30 UTC de 1º/mar = 22:30 de 28/fev em São Paulo (UTC-3).
    vi.setSystemTime(new Date("2026-03-01T01:30:00Z"));

    await notificarResponsavel(visitante(), false, "5541988887777");

    const { corpo } = ultimaChamada();
    expect(corpo.number).toBe("5541988887777");
    expect(corpo.text).toContain("28/02/2026 às 22:30");
    expect(corpo.text).toContain("*Nome:* Maria da Silva");
  });

  it("manda ao responsável a ficha completa do visitante, igual à do e-mail", () => {
    const texto = montarMensagemResponsavel(visitante(), false, new Date("2026-03-01T22:00:00Z"));

    for (const trecho of [
      "📋 *Novo visitante* — 01/03/2026 às 19:00",
      "*Nome:* Maria da Silva",
      "*Celular:* (41) 99747-9889",
      "*E-mail:* maria@exemplo.com",
      "*Sexo:* Feminino",
      "*Estado civil:* Casado(a)",
      "*Data de nascimento:* 20/05/1990",
      "*Endereço:* Rua das Flores, 100, Apto 12, CIC, Curitiba, CEP 81000-000",
      "*Tipo de moradia:* Apartamento",
      "*Como conheceu a igreja:* Convite",
      "*Convidado por:* João (41) 98888-7777",
      "*Pertence a outra igreja:* Nenhuma",
      "*Gostaria de:* Unir-se à igreja · Receber visita",
      "*Pedido de oração:*\nPela saúde da minha mãe.",
      "💬 Falar com Maria no WhatsApp: https://wa.me/5541997479889",
    ]) {
      expect(texto).toContain(trecho);
    }
    expect(texto).not.toContain("recorrente");
  });

  it("marca visitante recorrente e omite campos não preenchidos", () => {
    const texto = montarMensagemResponsavel(
      visitante({ email: "", pedidoOracao: "", outraIgreja: "", comoConheceu: undefined, convidadoPor: "" }),
      true
    );

    expect(texto).toContain("📋 *Visitante recorrente*");
    expect(texto).toContain("⟳ Este celular já apareceu em um cadastro anterior");
    expect(texto).not.toContain("*E-mail:*");
    expect(texto).not.toContain("*Pedido de oração:*");
    expect(texto).not.toContain("*Pertence a outra igreja:*");
  });
});

describe("enviarMensagemWhatsApp: falha passageira ou definitiva", () => {
  it("marca como passageira quando o servidor não responde a tempo", async () => {
    fetchMock.mockRejectedValue(Object.assign(new Error("timeout"), { name: "TimeoutError" }));
    const resultado = await enviarMensagemWhatsApp("41999990000", "oi");
    expect(resultado).toMatchObject({ sucesso: false, temporario: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("marca como passageira quando o servidor responde 5xx", async () => {
    fetchMock.mockResolvedValue(new Response("acordando", { status: 503 }));
    expect(await enviarMensagemWhatsApp("41999990000", "oi")).toMatchObject({ temporario: true });
  });

  it("não marca como passageira quando o pedido é recusado (4xx)", async () => {
    fetchMock.mockResolvedValue(new Response("número inválido", { status: 400 }));
    expect(await enviarMensagemWhatsApp("41999990000", "oi")).toMatchObject({ temporario: false });
  });
});


describe("montarMensagemResponsavel — respostas do formulário", () => {
  it("não mostra mais perguntas de aceite de mensagens na ficha", () => {
    const texto = montarMensagemResponsavel(visitante(), false);
    expect(texto).not.toContain("Aceita receber WhatsApp");
    expect(texto).not.toContain("Aceita mensagens da igreja");
  });

  it('mostra o que a pessoa escreveu quando marcou "Outro" em como conheceu a igreja', () => {
    const texto = montarMensagemResponsavel(
      visitante({ comoConheceu: "outro", comoConheceuOutro: "Moro perto da igreja" }),
      false
    );
    expect(texto).toContain("*Como conheceu a igreja:* Outro — Moro perto da igreja");
  });
});

describe("mensagens do cadastro de membro", () => {
  const MEMBRO = {
    nome: "  Maria da Silva ",
    celular: "41997479889",
    data_nascimento: "1960-05-20",
    sexo: "feminino" as const,
    cep: "81000000",
    endereco: "Rua das Flores",
    numero: "100",
    complemento: null,
    bairro: "CIC",
    cidade: "Curitiba",
  };

  it("confirma o cadastro para o membro pelo primeiro nome", () => {
    const texto = montarMensagemMembro("Maria da Silva");
    expect(texto).toMatch(/^Oi, Maria!/);
    expect(texto).toContain(IGREJA.nome);
  });

  it("manda a ficha em lista para o responsável", () => {
    const texto = montarMensagemResponsavelMembro(MEMBRO, "nova", new Date("2026-03-01T22:00:00Z"));
    expect(texto).toContain("*Novo membro cadastrado* — 01/03/2026 às 19:00");
    expect(texto).toContain("*Nome:* Maria da Silva");
    expect(texto).toContain("*Celular:* (41) 99747-9889");
    expect(texto).toContain("*Data de nascimento:* 20/05/1960");
    expect(texto).toContain("*Sexo:* Feminino");
    expect(texto).toContain("*Endereço:* Rua das Flores, 100, CIC, Curitiba, CEP 81000-000");
    expect(texto).toContain("https://wa.me/5541997479889");
    expect(texto).not.toContain("Já tinha ficha como visitante");
  });

  it("leva para a ficha do membro o que o visitante também responde", () => {
    const texto = montarMensagemResponsavelMembro({
      ...MEMBRO,
      email: "maria@exemplo.com",
      estado_civil: "viuvo",
      tipo_moradia: "apartamento",
      como_conheceu: "convite",
      convidado_por: "Ana",
      quer_visita: true,
      pedido_oracao: "Pela minha família",
    }, "nova");
    expect(texto).toContain("*E-mail:* maria@exemplo.com");
    expect(texto).toContain("*Estado civil:* Viúvo(a)");
    expect(texto).toContain("*Tipo de moradia:* Apartamento");
    expect(texto).toContain("*Como conheceu a igreja:* Convite");
    expect(texto).toContain("*Convidado por:* Ana");
    expect(texto).toContain("*Gostaria de:* Receber visita");
    expect(texto).toContain("*Pedido de oração:*\nPela minha família");
  });

  it("avisa quando um visitante virou membro e pula campos vazios", () => {
    const texto = montarMensagemResponsavelMembro(
      { ...MEMBRO, sexo: null, endereco: null, numero: null, bairro: null, cidade: null, cep: null },
      "visitante"
    );
    expect(texto).toContain("*Visitante agora é membro*");
    expect(texto).toContain("Já tinha ficha como visitante");
    expect(texto).not.toContain("*Sexo:*");
    expect(texto).not.toContain("*Endereço:*");
  });
});
