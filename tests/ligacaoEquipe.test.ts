import { describe, expect, it } from "vitest";
import {
  acharFicha,
  camposFaltando,
  conviteDeCadastro,
  mesmaPessoa,
  nomeDeChamada,
  resumoDosCadastros,
  rotuloDaEquipe,
  situacaoDoCadastro,
} from "@/lib/equipe/ligacao";

const ficha = (id: string, nome: string, celular: string, tipo: "membro" | "visitante" = "membro") => ({
  id,
  nome,
  celular,
  tipo,
});

describe("ligação entre equipe e ficha", () => {
  it("ignora tratamento e acento no primeiro nome", () => {
    expect(nomeDeChamada("Pr. Marcelo Souza")).toBe("marcelo");
    expect(nomeDeChamada("Irmã Célia")).toBe("celia");
    expect(mesmaPessoa({ nome: "Pr. Marcelo", celular: "41999990000" }, { nome: "Marcelo Souza", celular: "41999990000" })).toBe(true);
  });

  it("não liga quem só divide o celular da família", () => {
    const fichas = [ficha("1", "Ana Souza", "41999990000")];
    expect(acharFicha({ nome: "Marcelo Souza", celular: "41999990000" }, fichas)).toBeNull();
  });

  it("prefere a ficha de membro e respeita as já ligadas", () => {
    const fichas = [ficha("1", "Marcelo", "41999990000", "visitante"), ficha("2", "Marcelo Souza", "41999990000")];
    expect(acharFicha({ nome: "Marcelo", celular: "41999990000" }, fichas)?.id).toBe("2");
    expect(acharFicha({ nome: "Marcelo", celular: "41999990000" }, fichas, new Set(["2"]))?.id).toBe("1");
  });

  it("situação do cadastro e o resumo contam só quem precisa", () => {
    expect(situacaoDoCadastro({ precisa_ficha: true }, { tipo: "membro" })).toBe("feito");
    expect(situacaoDoCadastro({ precisa_ficha: true }, { tipo: "visitante" })).toBe("so_visitante");
    expect(situacaoDoCadastro({ precisa_ficha: true }, null)).toBe("falta");
    expect(situacaoDoCadastro({ precisa_ficha: false }, null)).toBe("nao_precisa");
    expect(
      resumoDosCadastros([
        { ativo: true, situacao: "feito" },
        { ativo: true, situacao: "falta" },
        { ativo: false, situacao: "falta" },
        { ativo: true, situacao: "nao_precisa" },
      ])
    ).toEqual({ feitos: 1, total: 2 });
  });

  it("etiqueta mostra o casal ou o papel", () => {
    const ele = { id: "e", nome: "João Silva" };
    const ela = { id: "a", nome: "Maria Silva" };
    const casais = [{ ele, ela, ativo: true }] as never;
    expect(rotuloDaEquipe({ id: "e", papel: "visitador", ativo: true }, casais)).toBe("Casal visitador · com Maria");
    expect(rotuloDaEquipe({ id: "x", papel: "responsavel", ativo: true }, casais)).toBe("Equipe · Responsável");
    expect(rotuloDaEquipe({ id: "x", papel: "responsavel", ativo: false }, casais)).toBeNull();
  });

  it("lista o que falta no perfil e monta o convite", () => {
    expect(camposFaltando(null)).toContain("Data de nascimento");
    expect(camposFaltando({ celular: "41999990000", email: "a@b.com" })).not.toContain("E-mail");
    expect(conviteDeCadastro("Graciela Souza", "https://x.app")).toContain("Oi, Graciela!");
    expect(conviteDeCadastro("Graciela", "https://x.app")).toContain("https://x.app/membros");
  });
});
