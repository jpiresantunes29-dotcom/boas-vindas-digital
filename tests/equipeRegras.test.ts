import { describe, expect, it } from "vitest";
import { diaAmigavel, horaCurta, idade, nascimentoNoAno, proximoAniversario, somarDias, hojeNaIgreja } from "@/lib/equipe/datas";
import { impedimento, montarParabens, TEXTOS_PADRAO } from "@/lib/equipe/mensagensAniversario";
import { enderecoDaPessoa, podeTestarMensagens, primeiroNome, type Pessoa } from "@/lib/equipe/tipos";
import { errosPorCampo, pessoaSchema, pedidoSchema, diaEHoraSchema, mudancaSchema, celularDeAcesso } from "@/lib/equipe/validacao";

const PESSOA: Pessoa = {
  id: "1",
  nome: "Maria de Souza",
  celular: "41999990000",
  email: null,
  tipo: "membro",
  sexo: null,
  data_nascimento: "1960-03-05",
  endereco: "Rua A",
  numero: "10",
  complemento: null,
  bairro: "Centro",
  cidade: "Curitiba",
  cep: null,
  pedido_oracao: null,
  pediu_visita_em: null,
  observacoes: null,
  receber_mensagens: true,
  parou_mensagens_em: null,
  autorizacao_responsavel: false,
  foto_em: null,
  created_at: "2026-01-01T00:00:00Z",
};

describe("datas da equipe", () => {
  it("usa o dia de Curitiba, mesmo quando em UTC já é amanhã", () => {
    expect(hojeNaIgreja(new Date("2026-12-10T01:30:00Z"))).toBe("2026-12-09");
  });

  it("conta a idade só depois do aniversário", () => {
    expect(idade("2008-12-10", "2026-12-09")).toBe(17);
    expect(idade("2008-12-09", "2026-12-09")).toBe(18);
  });

  it("comemora 29/02 em 28/02 nos anos comuns (RN08)", () => {
    expect(nascimentoNoAno("1996-02-29", 2027)).toBe("2027-02-28");
    expect(nascimentoNoAno("1996-02-29", 2028)).toBe("2028-02-29");
  });

  it("acha o próximo aniversário, inclusive na virada do ano", () => {
    expect(proximoAniversario("1990-12-09", "2026-12-09")).toBe("2026-12-09");
    expect(proximoAniversario("1990-01-02", "2026-12-30")).toBe("2027-01-02");
    expect(somarDias("2026-12-30", 6)).toBe("2027-01-05");
  });

  it("escreve dia e hora como se fala", () => {
    expect(diaAmigavel("2026-12-09", "2026-12-09")).toBe("Hoje");
    expect(diaAmigavel("2026-12-10", "2026-12-09")).toBe("Amanhã");
    expect(diaAmigavel("2026-12-12", "2026-12-09")).toBe("Sábado, 12 de dezembro");
    expect(horaCurta("19:30:00")).toBe("19h30");
    expect(horaCurta("09:00")).toBe("9h");
  });
});

describe("quem recebe parabéns", () => {
  const hoje = "2026-12-09";

  it("libera quem aceitou, é adulto e tem celular", () => {
    expect(impedimento(PESSOA, hoje)).toBeNull();
  });

  it("respeita o pedido de parar, a falta de aceite e a falta de celular", () => {
    expect(impedimento({ ...PESSOA, parou_mensagens_em: "2026-01-01" }, hoje)).toBe("Não recebe mensagens automáticas");
    expect(impedimento({ ...PESSOA, receber_mensagens: false }, hoje)).toBe("Não recebe mensagens automáticas");
    expect(impedimento({ ...PESSOA, celular: "" }, hoje)).toMatch(/Sem WhatsApp/);
  });

  it("exige autorização para menor de 18 anos (RN06)", () => {
    const menor = { ...PESSOA, data_nascimento: "2012-01-01" };
    expect(impedimento(menor, hoje)).toMatch(/Menor/);
    expect(impedimento({ ...menor, autorizacao_responsavel: true }, hoje)).toBeNull();
  });

  it("usa o texto do tipo da pessoa e o primeiro nome", () => {
    expect(montarParabens(TEXTOS_PADRAO, PESSOA)).toContain("Feliz aniversário, Maria!");
    expect(montarParabens(TEXTOS_PADRAO, PESSOA)).toContain("Sua igreja");
    expect(montarParabens(TEXTOS_PADRAO, { ...PESSOA, tipo: "visitante" })).toContain(
      "receber você de novo"
    );
  });
});

describe("validação das fichas e visitas", () => {
  const VAZIA = {
    nome: "João",
    celular: "",
    data_nascimento: "",
    sexo: "",
    cep: "",
    endereco: "",
    numero: "",
    complemento: "",
    bairro: "",
    cidade: "",
  };

  it("aceita ficha só com o nome", () => {
    expect(pessoaSchema.parse(VAZIA)).toMatchObject({
      nome: "João",
      celular: "",
      data_nascimento: null,
      sexo: null,
      endereco: null,
    });
  });

  it("explica o campo errado em português", () => {
    const lido = pessoaSchema.safeParse({ ...VAZIA, celular: "123", data_nascimento: "incompleta" });
    expect(lido.success).toBe(false);
    expect(errosPorCampo(lido.error!)).toMatchObject({
      celular: expect.stringContaining("Confira o número"),
      data_nascimento: "Confira o dia, o mês e o ano com 4 números (ex.: 1954).",
    });
  });

  it("o pedido de visita não pede dia nem quem vai", () => {
    const lido = pedidoSchema.safeParse({
      pessoaId: "3f1c2b1a-9d4e-4c6b-8a2f-1b2c3d4e5f60",
      endereco: "Rua A, 10",
      observacao: "",
    });
    expect(lido.success).toBe(true);
    expect(errosPorCampo(pedidoSchema.safeParse({ pessoaId: "x", endereco: "", observacao: "" }).error!)).toMatchObject({
      pessoaId: "Escolha quem será visitado.",
      endereco: "Informe o endereço.",
    });
  });

  it("dia e hora vão juntos: os dois ou nenhum", () => {
    expect(diaEHoraSchema.safeParse({ data: "", hora: "" }).success).toBe(true);
    expect(diaEHoraSchema.safeParse({ data: "2026-12-20", hora: "19:30" }).data).toEqual({ data: "2026-12-20", hora: "19:30" });
    expect(errosPorCampo(diaEHoraSchema.safeParse({ data: "2026-12-20", hora: "" }).error!).hora).toBe("Escolha o dia e o horário.");
    expect(mudancaSchema.safeParse({ data: "", hora: "", endereco: "Rua A", observacao: "", casalId: "" }).data?.casalId).toBeNull();
  });

  it("monta o endereço sem vírgulas sobrando", () => {
    expect(enderecoDaPessoa(PESSOA)).toBe("Rua A, 10, Centro, Curitiba");
  });
});

describe("como chamar a pessoa", () => {
  it("mantém o tratamento junto do nome", () => {
    expect(primeiroNome("Dona Célia Ramos")).toBe("Dona Célia");
    expect(primeiroNome("Seu Antônio Lima")).toBe("Seu Antônio");
    expect(primeiroNome("Maria de Souza")).toBe("Maria");
    expect(primeiroNome("Irmão")).toBe("Irmão");
  });
});

describe("celular digitado de jeitos diferentes", () => {
  it("aceita o zero do interurbano e o +55", () => {
    expect(celularDeAcesso.parse("041 99888-7766")).toBe("41998887766");
    expect(celularDeAcesso.parse("+55 41 99888-7766")).toBe("41998887766");
    expect(celularDeAcesso.parse("(55) 99999-8888")).toBe("55999998888");
  });
});

describe("podeTestarMensagens", () => {
  it("libera o teste de mensagens só para o criador do sistema e o pastor sênior", () => {
    expect(podeTestarMensagens({ criador: true, cargo: null })).toBe(true);
    expect(podeTestarMensagens({ criador: false, cargo: "Pastor sênior" })).toBe(true);
    expect(podeTestarMensagens({ criador: false, cargo: null })).toBe(false);
  });
});
