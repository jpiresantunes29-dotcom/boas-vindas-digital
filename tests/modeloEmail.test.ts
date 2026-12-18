// @vitest-environment node
import { describe, expect, it } from "vitest";
import { arquivoDaAgenda, linkGoogleAgenda } from "@/lib/notificacao/agenda";
import { blocosDoWhatsApp, formatarLinha, montarEmail } from "@/lib/notificacao/modeloEmail";
import { montarParabensEmail, TEXTOS_PADRAO, EMAIL_PADRAO } from "@/lib/equipe/mensagensAniversario";
import { montarConviteEmail, type Culto } from "@/lib/equipe/textosCultos";

describe("blocosDoWhatsApp", () => {
  it("transforma ficha em tabela, link sozinho em botão e parágrafos em texto", () => {
    const blocos = blocosDoWhatsApp(
      "Oi, Ana! 👋\n\nChegou um pedido de visita 🏠 Esta é a ficha:\n\n*Nome:* Maria\n*Pedido de oração:*\nPela família.\n\nVocês podem ir? Toque aqui:\nhttps://site.com/visita/1/2/abc"
    );
    expect(blocos.map((b) => b.tipo)).toEqual(["texto", "texto", "ficha", "texto", "botoes"]);
    expect(blocos[2]).toEqual({
      tipo: "ficha",
      linhas: [
        { rotulo: "Nome", valor: "Maria" },
        { rotulo: "Pedido de oração", valor: "Pela família." },
      ],
    });
    expect(blocos[3]).toEqual({ tipo: "texto", texto: "Vocês podem ir? Toque aqui." });
    expect(blocos[4]).toMatchObject({ botoes: [{ rotulo: "Abrir a visita" }] });
  });

  it("formata negrito e itálico do WhatsApp e escapa HTML", () => {
    expect(formatarLinha("Visita para *Maria* <b>_hoje_</b>")).toBe(
      "Visita para <strong>Maria</strong> &lt;b&gt;_hoje_&lt;/b&gt;"
    );
    expect(formatarLinha("_\"oi\"_ fim")).toBe("<em>&quot;oi&quot;</em> fim");
  });
});

describe("montarEmail", () => {
  it("leva logo, título e rodapé público com como parar de receber", () => {
    const { html, texto } = montarEmail({
      selo: "Aniversário",
      titulo: "Feliz aniversário, Ana!",
      publico: true,
      blocos: [{ tipo: "texto", texto: "Parabéns!" }, { tipo: "cultos" }],
    });
    expect(html).toContain("cid:logo-igreja");
    expect(html).toContain("Feliz aniversário, Ana!");
    expect(html).toContain("Prefere não receber e-mails?");
    expect(html).toContain("Culto da Família");
    expect(texto).toContain("Prefere não receber e-mails?");
  });

  it("e-mail da equipe não pede para responder", () => {
    const { html } = montarEmail({ selo: "Visita", titulo: "Visita", publico: false, blocos: [] });
    expect(html).not.toContain("Prefere não receber");
    expect(html).toContain("Aviso automático do sistema da equipe");
  });
});

describe("agenda da visita", () => {
  const evento = {
    visitaId: "abc",
    data: "2026-12-20",
    hora: "19:30:00",
    titulo: "Visita a Maria, da Silva",
    endereco: "Rua A; 10",
    descricao: "Linha 1\nLinha 2",
  };

  it("monta o .ics em UTC, com o mesmo UID e escapando o texto", () => {
    const ics = arquivoDaAgenda(evento, false, new Date("2026-12-18T12:00:00Z"));
    expect(ics).toContain("UID:visita-abc@aliancacristacuritiba");
    expect(ics).toContain("DTSTART:20261220T223000Z");
    expect(ics).toContain("DTEND:20261221T000000Z");
    expect(ics).toContain("SUMMARY:Visita a Maria\\, da Silva");
    expect(ics).toContain("LOCATION:Rua A\\; 10");
    expect(ics).toContain("STATUS:CONFIRMED");
    expect(arquivoDaAgenda(evento, true)).toContain("METHOD:CANCEL");
    for (const linha of ics.split("\r\n")) expect(Buffer.byteLength(linha)).toBeLessThanOrEqual(75);
  });

  it("monta o link do Google Agenda", () => {
    const url = new URL(linkGoogleAgenda(evento));
    expect(url.searchParams.get("dates")).toBe("20261220T223000Z/20261221T000000Z");
    expect(url.searchParams.get("text")).toBe("Visita a Maria, da Silva");
  });
});

describe("textos de e-mail personalizados", () => {
  it("aniversário usa o texto do WhatsApp quando o do e-mail fica em branco", () => {
    const r = montarParabensEmail(TEXTOS_PADRAO, EMAIL_PADRAO, { nome: "Ana Lima", tipo: "membro" });
    expect(r.assunto).toBe("Feliz aniversário, Ana!");
    expect(r.texto).toBe(TEXTOS_PADRAO.membro.replace("{nome}", "Ana"));
    const proprio = montarParabensEmail(TEXTOS_PADRAO, { ...EMAIL_PADRAO, texto_membro: "Oi {nome}, só no e-mail" }, {
      nome: "Ana Lima",
      tipo: "membro",
    });
    expect(proprio.texto).toBe("Oi Ana, só no e-mail");
  });

  it("convite por e-mail troca {culto} e {horario} no assunto", () => {
    const culto: Culto = {
      id: "domingo",
      nome: "Culto da Família",
      dia_semana: 0,
      horario: "19:00:00",
      texto_convite: "Oi, {nome}! Hoje tem {culto}.",
      texto_lembrete: "Falta pouco",
      assunto_email: null,
      texto_email: null,
      horas_antes: 3,
      para_membros: true,
      para_visitantes: true,
      ativo: true,
    };
    expect(montarConviteEmail(culto, "Ana")).toEqual({
      assunto: "Culto da Família hoje, às 19h",
      texto: "Oi, Ana! Hoje tem Culto da Família.",
    });
  });
});
