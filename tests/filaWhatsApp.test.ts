// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// ---------------------------------------------------------------------------
// Banco de mentira: só o que a fila usa do cliente do Supabase
// ---------------------------------------------------------------------------

type Linha = Record<string, unknown>;
const tabelas: Record<string, Linha[]> = {};

function consulta(nome: string) {
  const filtros: ((l: Linha) => boolean)[] = [];
  let acao: { tipo: "select" | "update" | "insert" | "delete"; dados?: Linha } = { tipo: "select" };
  let limite = Infinity;
  const linhas = () => (tabelas[nome] ??= []);

  const executar = () => {
    if (acao.tipo === "insert") {
      linhas().push({ id: crypto.randomUUID(), created_at: new Date().toISOString(), situacao: "pendente", ...acao.dados });
      return { data: null, error: null };
    }
    const alvo = linhas().filter((l) => filtros.every((f) => f(l))).slice(0, limite);
    if (acao.tipo === "update") alvo.forEach((l) => Object.assign(l, acao.dados));
    if (acao.tipo === "delete") tabelas[nome] = linhas().filter((l) => !alvo.includes(l));
    return { data: alvo.map((l) => ({ ...l })), error: null };
  };

  const q = {
    select: () => q,
    insert: (dados: Linha) => ((acao = { tipo: "insert", dados }), q),
    update: (dados: Linha) => ((acao = { tipo: "update", dados }), q),
    delete: () => ((acao = { tipo: "delete" }), q),
    eq: (c: string, v: unknown) => (filtros.push((l) => l[c] === v), q),
    in: (c: string, v: unknown[]) => (filtros.push((l) => v.includes(l[c])), q),
    lt: (c: string, v: string) => (filtros.push((l) => String(l[c] ?? "") < v), q),
    lte: (c: string, v: string) => (filtros.push((l) => String(l[c] ?? "") <= v), q),
    order: () => q,
    maybeSingle: () => ({
      then: (ok: (r: unknown) => unknown) =>
        Promise.resolve(executar()).then((r) => ok({ ...r, data: (r.data as Linha[] | null)?.[0] ?? null })),
    }),
    limit: (n: number) => ((limite = n), q),
    then: (ok: (r: unknown) => unknown) => Promise.resolve(executar()).then(ok),
  };
  return q;
}

vi.mock("@/lib/equipe/banco", () => ({
  banco: () => ({ from: consulta }),
  dados: (r: { data: unknown }) => r.data,
}));

import { enviarOuGuardar, ESPERAS_MIN, processarFila } from "@/lib/notificacao/filaWhatsApp";

const fetchMock = vi.fn<typeof fetch>();
const semResposta = () => Promise.reject(Object.assign(new Error("timeout"), { name: "TimeoutError" }));
const enviou = () => Promise.resolve(new Response("{}", { status: 201 }));
const fila = () => tabelas.fila_whatsapp ?? [];
const chamadasDeEnvio = () => fetchMock.mock.calls.filter(([url]) => String(url).includes("sendText")).length;

beforeEach(() => {
  for (const nome of Object.keys(tabelas)) delete tabelas[nome];
  vi.stubEnv("EVOLUTION_API_URL", "https://evolution.exemplo.com");
  vi.stubEnv("EVOLUTION_API_KEY", "chave");
  vi.stubEnv("EVOLUTION_INSTANCE", "igreja");
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.useFakeTimers({ toFake: ["Date", "setTimeout"] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Avança o relógio e deixa as pausas entre envios correrem. */
async function rodar<T>(promessa: Promise<T>) {
  await vi.runAllTimersAsync();
  return promessa;
}

describe("enviarOuGuardar", () => {
  it("envia na hora quando o servidor responde, sem usar a fila", async () => {
    fetchMock.mockImplementation(enviou);
    expect(await enviarOuGuardar("41999990000", "oi")).toBe("enviada");
    expect(fila()).toHaveLength(0);
  });

  it("guarda na fila quando o servidor está dormindo", async () => {
    vi.setSystemTime(new Date("2026-12-10T12:00:00Z"));
    fetchMock.mockImplementation(semResposta);
    expect(await enviarOuGuardar("41999990000", "oi", "aniversario:p1:2026")).toBe("na_fila");
    expect(fila()).toHaveLength(1);
    expect(fila()[0]).toMatchObject({ destino: "41999990000", origem: "aniversario:p1:2026", tentativas: 1 });
  });

  it("depois de uma falha, os próximos envios vão direto para a fila sem esperar", async () => {
    vi.setSystemTime(new Date("2026-12-10T13:00:00Z"));
    fetchMock.mockImplementation(semResposta);
    await enviarOuGuardar("41999990001", "a");
    await enviarOuGuardar("41999990002", "b");
    await enviarOuGuardar("41999990003", "c");
    expect(chamadasDeEnvio()).toBe(1);
    expect(fila()).toHaveLength(3);
  });

  it("não guarda mensagem recusada pelo WhatsApp (número inválido)", async () => {
    vi.setSystemTime(new Date("2026-12-10T14:00:00Z"));
    fetchMock.mockResolvedValue(new Response("número inválido", { status: 400 }));
    expect(await enviarOuGuardar("41999990000", "oi")).toBe("falhou");
    expect(fila()).toHaveLength(0);
  });
});

describe("processarFila", () => {
  function guardar(linha: Linha) {
    (tabelas.fila_whatsapp ??= []).push({
      id: crypto.randomUUID(),
      situacao: "pendente",
      tentativas: 1,
      origem: null,
      created_at: "2026-12-10T10:00:00.000Z",
      proxima_em: "2026-12-10T10:00:00.000Z",
      ...linha,
    });
  }

  beforeEach(() => vi.setSystemTime(new Date("2026-12-10T15:00:00Z")));

  it("envia o que está pendente e avisa o aniversário que a mensagem saiu", async () => {
    fetchMock.mockImplementation(enviou);
    tabelas.mensagens = [{ pessoa_id: "p1", tipo: "aniversario", ano: 2026, situacao: "na_fila" }];
    guardar({ destino: "41999990001", texto: "parabéns", origem: "aniversario:p1:2026" });

    const resultado = await rodar(processarFila());

    expect(resultado).toEqual({ enviadas: 1, adiadas: 0, desistencias: 0 });
    expect(fila()[0].situacao).toBe("enviada");
    expect(tabelas.mensagens[0].situacao).toBe("enviada");
  });

  it("não chama o WhatsApp quando não há nada pendente", async () => {
    expect(await rodar(processarFila())).toEqual({ enviadas: 0, adiadas: 0, desistencias: 0 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("não envia antes da hora marcada", async () => {
    guardar({ destino: "41999990001", texto: "oi", proxima_em: "2026-12-10T16:00:00.000Z" });
    await rodar(processarFila());
    expect(chamadasDeEnvio()).toBe(0);
  });

  it("se o servidor continua fora, adia o lote inteiro gastando só uma tentativa", async () => {
    fetchMock.mockImplementation(semResposta);
    guardar({ destino: "41999990001", texto: "a" });
    guardar({ destino: "41999990002", texto: "b" });

    const resultado = await rodar(processarFila());

    expect(resultado.adiadas).toBe(2);
    expect(chamadasDeEnvio()).toBe(1);
    expect(fila().map((l) => [l.situacao, l.tentativas])).toEqual([
      ["pendente", 2],
      ["pendente", 1],
    ]);
  });

  it("desiste depois de todas as esperas e marca o aniversário como não enviado", async () => {
    fetchMock.mockImplementation(semResposta);
    tabelas.mensagens = [{ pessoa_id: "p1", tipo: "aniversario", ano: 2026, situacao: "na_fila" }];
    guardar({ destino: "41999990001", texto: "x", origem: "aniversario:p1:2026", tentativas: ESPERAS_MIN.length });

    expect((await rodar(processarFila())).desistencias).toBe(1);
    expect(fila()[0].situacao).toBe("desistiu");
    expect(tabelas.mensagens[0].situacao).toBe("falhou");
  });

  it("devolve à fila um envio que ficou preso no meio", async () => {
    fetchMock.mockImplementation(enviou);
    guardar({ destino: "41999990001", texto: "x", situacao: "enviando", tentou_em: "2026-12-10T14:00:00.000Z" });
    await rodar(processarFila());
    expect(fila()[0].situacao).toBe("enviada");
  });
});

describe("enviarOuGuardar: botão apertado", () => {
  it("tenta na hora mesmo logo depois de outra falha", async () => {
    vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));
    fetchMock.mockImplementationOnce(semResposta).mockImplementation(enviou);
    expect(await enviarOuGuardar("41999990001", "a")).toBe("na_fila");
    expect(await enviarOuGuardar("41999990002", "b", undefined, { tentarAgora: true })).toBe("enviada");
  });
});

describe("convite de culto com imagem", () => {
  it("manda a imagem com a legenda e marca a pessoa como enviada", async () => {
    tabelas.imagens_culto = [{ id: "img1", imagem: "BASE64" }];
    tabelas.envios_culto_pessoas = [{ envio_id: "e1", pessoa_id: "p1", situacao: "na_fila" }];
    tabelas.fila_whatsapp = [
      {
        id: "f1",
        destino: "41999990000",
        texto: "Oi, Maria! Hoje tem culto.",
        origem: "culto:e1:p1",
        midia: "imagem_culto:img1",
        situacao: "pendente",
        tentativas: 0,
        proxima_em: new Date(0).toISOString(),
        created_at: new Date(0).toISOString(),
      },
    ];
    fetchMock.mockImplementation(enviou);

    await rodar(processarFila());

    const envio = fetchMock.mock.calls.find(([url]) => String(url).includes("sendMedia"));
    expect(envio).toBeDefined();
    expect(JSON.parse(String(envio![1]!.body))).toMatchObject({
      number: "5541999990000",
      mediatype: "image",
      caption: "Oi, Maria! Hoje tem culto.",
      media: "BASE64",
    });
    expect(tabelas.envios_culto_pessoas[0].situacao).toBe("enviada");
  });
});
