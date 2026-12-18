import { describe, expect, it } from "vitest";
import { membroSchema } from "@/lib/equipe/validacao";

const BASE = {
  nome: "Maria da Silva",
  celular: "41997479889",
  email: "",
  data_nascimento: "1960-05-20",
  sexo: "feminino",
  estado_civil: "",
  cep: "",
  endereco: "",
  numero: "",
  complemento: "",
  bairro: "",
  cidade: "",
  tipo_moradia: "",
  como_conheceu: "",
  como_conheceu_outro: "",
  convidado_por: "",
  pedido_oracao: "",
  quer_visita: "",
};

describe("cadastro de membro com os campos do visitante", () => {
  it("aceita tudo em branco nos campos novos", () => {
    const lido = membroSchema.parse(BASE);
    expect(lido.estado_civil).toBeNull();
    expect(lido.tipo_moradia).toBeNull();
    expect(lido.como_conheceu).toBeNull();
    expect(lido.email).toBeNull();
    expect(lido.quer_visita).toBe(false);
  });

  it("lê estado civil, moradia, e-mail, pedido de oração e visita", () => {
    const lido = membroSchema.parse({
      ...BASE,
      email: "maria@exemplo.com",
      estado_civil: "casado",
      tipo_moradia: "condominio",
      pedido_oracao: "Pela família",
      quer_visita: "sim",
    });
    expect(lido).toMatchObject({
      email: "maria@exemplo.com",
      estado_civil: "casado",
      tipo_moradia: "condominio",
      pedido_oracao: "Pela família",
      quer_visita: true,
    });
  });

  it("pede quem convidou e o texto do 'Outro'", () => {
    const convite = membroSchema.safeParse({ ...BASE, como_conheceu: "convite" });
    expect(convite.success).toBe(false);
    expect(convite.error?.issues[0].path).toEqual(["convidado_por"]);
    const outro = membroSchema.safeParse({ ...BASE, como_conheceu: "outro" });
    expect(outro.error?.issues[0].path).toEqual(["como_conheceu_outro"]);
  });

  it("descarta o texto que não combina com a resposta marcada", () => {
    const lido = membroSchema.parse({ ...BASE, como_conheceu: "internet", convidado_por: "Ana" });
    expect(lido.convidado_por).toBeNull();
  });

  it("recusa e-mail inválido", () => {
    expect(membroSchema.safeParse({ ...BASE, email: "maria" }).success).toBe(false);
  });
});
