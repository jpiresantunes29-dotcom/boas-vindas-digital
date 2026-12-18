import { enderecoCompleto, IGREJA, linkWhatsApp } from "@/lib/config/igreja";

// Modelo único dos e-mails (sem banco e sem envio): a mesma cara da Aliança em todos.

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export type Botao = { rotulo: string; url: string; secundario?: boolean };

export type LinhaFicha = { rotulo: string; valor: string; link?: string };

export type Bloco =
  | { tipo: "texto"; texto: string }
  | { tipo: "ficha"; linhas: LinhaFicha[] }
  | { tipo: "botoes"; botoes: Botao[] }
  | { tipo: "imagem"; cid: string; alt: string }
  | { tipo: "destaque"; texto: string }
  | { tipo: "cultos" };

export type DadosEmail = {
  /** Linha pequena acima do título, como "Visitas" ou "Aniversário". */
  selo: string;
  titulo: string;
  blocos: Bloco[];
  /** Para membros e visitantes: rodapé com cultos, contatos e como parar de receber. */
  publico: boolean;
  /** Texto que aparece ao lado do assunto na caixa de entrada. */
  resumo?: string;
};

export const CID_LOGO = "logo-igreja";
export const ENDERECO_MAPA = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
  `${IGREJA.endereco.logradouro}, ${IGREJA.endereco.bairro}, ${IGREJA.endereco.cidade} - ${IGREJA.endereco.estado}`
)}`;

// ---------------------------------------------------------------------------
// Cores e fontes
// ---------------------------------------------------------------------------

const AZUL = "#0c183c";
const AZUL_SUAVE = "#3d4563";
const CINZA_FUNDO = "#f1f2f6";
const CINZA_LINHA = "#e3e5ec";
const CINZA_TEXTO = "#6b7086";
const FONTE = "'Metropolis','Montserrat','Helvetica Neue',Helvetica,Arial,sans-serif";

// ---------------------------------------------------------------------------
// Texto: escapar e formatar como no WhatsApp
// ---------------------------------------------------------------------------

export function escapeHtml(valor: string): string {
  return valor
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const URL_SOLTA = /https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)]/g;

/** *negrito*, _itálico_ e links do WhatsApp viram HTML. */
export function formatarLinha(texto: string): string {
  return escapeHtml(texto)
    .replace(URL_SOLTA, (url) => `<a href="${url}" style="color:${AZUL};font-weight:600">${url}</a>`)
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=$|[\s.,;:!?)])/g, "$1<strong>$2</strong>")
    .replace(/(^|[\s(])_([^_\n]+)_(?=$|[\s.,;:!?)])/g, "$1<em>$2</em>");
}

/** Versão só texto: tira as marcas do WhatsApp. */
export function semMarcas(texto: string): string {
  return texto
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=$|[\s.,;:!?)])/g, "$1$2")
    .replace(/(^|[\s(])_([^_\n]+)_(?=$|[\s.,;:!?)])/g, "$1$2");
}

// ---------------------------------------------------------------------------
// Do texto do WhatsApp para os blocos do e-mail
// ---------------------------------------------------------------------------

const LINHA_DE_FICHA = /^\*([^*]+):\*\s?(.*)$/;
const SO_URL = /^https?:\/\/\S+$/;

function rotuloDoLink(url: string): string {
  if (url.includes("wa.me/")) return "Abrir conversa no WhatsApp";
  if (url.includes("/visita/") || url.includes("/equipe/visitas/")) return "Abrir a visita";
  if (url.includes("/equipe")) return "Abrir no sistema";
  return "Abrir";
}

/**
 * Converte uma mensagem do WhatsApp em blocos: parágrafos, fichas em lista
 * ("*Nome:* Maria") viram tabela e um link sozinho na linha vira botão.
 */
export function blocosDoWhatsApp(mensagem: string, rotuloBotao?: string): Bloco[] {
  const blocos: Bloco[] = [];
  let ficha: LinhaFicha[] | null = null;
  let paragrafo: string[] = [];

  const fecharParagrafo = () => {
    const texto = paragrafo.join("\n").trim().replace(/:$/, ".");
    if (texto) blocos.push({ tipo: "texto", texto });
    paragrafo = [];
  };
  const fecharFicha = () => {
    if (ficha?.length) blocos.push({ tipo: "ficha", linhas: ficha });
    ficha = null;
  };

  for (const linha of mensagem.replaceAll("\r\n", "\n").split("\n")) {
    const limpa = linha.trim();
    const daFicha = LINHA_DE_FICHA.exec(limpa);
    if (daFicha) {
      fecharParagrafo();
      ficha ??= [];
      ficha.push({ rotulo: daFicha[1].trim(), valor: daFicha[2].trim() });
      continue;
    }
    if (ficha && limpa && ficha.at(-1)!.valor === "") {
      // Valor na linha de baixo, como no pedido de oração.
      ficha.at(-1)!.valor = limpa;
      continue;
    }
    if (ficha && limpa && ficha.at(-1)!.rotulo.toLowerCase().includes("oração")) {
      ficha.at(-1)!.valor += `\n${limpa}`;
      continue;
    }
    if (!limpa) {
      fecharFicha();
      fecharParagrafo();
      continue;
    }
    if (SO_URL.test(limpa)) {
      fecharFicha();
      fecharParagrafo();
      blocos.push({ tipo: "botoes", botoes: [{ rotulo: rotuloBotao ?? rotuloDoLink(limpa), url: limpa }] });
      continue;
    }
    fecharFicha();
    paragrafo.push(linha);
  }
  fecharFicha();
  fecharParagrafo();
  return blocos;
}

// ---------------------------------------------------------------------------
// HTML de cada bloco
// ---------------------------------------------------------------------------

function htmlTexto(texto: string): string {
  return texto
    .split(/\n{2,}/)
    .map(
      (p) =>
        `<p style="margin:0 0 16px;font-family:${FONTE};font-size:16px;line-height:1.65;color:${AZUL}">${formatarLinha(p).replaceAll("\n", "<br>")}</p>`
    )
    .join("\n");
}

function htmlFicha(linhas: LinhaFicha[]): string {
  const celulas = linhas
    .map((l, i) => {
      const valor = l.link
        ? `<a href="${escapeHtml(l.link)}" style="color:${AZUL};font-weight:600">${escapeHtml(l.valor)}</a>`
        : formatarLinha(l.valor).replaceAll("\n", "<br>");
      const borda = i === linhas.length - 1 ? "" : `border-bottom:1px solid ${CINZA_LINHA};`;
      return `<tr><td style="padding:12px 18px;${borda}font-family:${FONTE}">
        <div style="font-size:12px;letter-spacing:0.06em;text-transform:uppercase;color:${CINZA_TEXTO};font-weight:600;margin-bottom:3px">${escapeHtml(l.rotulo)}</div>
        <div style="font-size:16px;line-height:1.5;color:${AZUL}">${valor}</div>
      </td></tr>`;
    })
    .join("\n");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 20px;background:${CINZA_FUNDO};border-radius:12px">${celulas}</table>`;
}

function htmlBotoes(botoes: Botao[]): string {
  const itens = botoes
    .map((b) => {
      const fundo = b.secundario ? "#ffffff" : AZUL;
      const cor = b.secundario ? AZUL : "#ffffff";
      return `<a href="${escapeHtml(b.url)}" style="display:inline-block;margin:0 8px 10px 0;padding:14px 26px;background:${fundo};color:${cor};border:2px solid ${AZUL};border-radius:999px;font-family:${FONTE};font-size:15px;font-weight:700;text-decoration:none">${escapeHtml(b.rotulo)}</a>`;
    })
    .join("");
  return `<div style="margin:4px 0 14px">${itens}</div>`;
}

function htmlCultos(): string {
  const colunas = IGREJA.cultos
    .map(
      (c) => `<td width="50%" valign="top" style="padding:16px 18px;font-family:${FONTE}">
        <div style="font-size:12px;letter-spacing:0.06em;text-transform:uppercase;color:${CINZA_TEXTO};font-weight:600">${escapeHtml(c.dia)}</div>
        <div style="font-size:24px;font-weight:800;color:${AZUL};line-height:1.2">${escapeHtml(c.rotuloHorario)}</div>
        <div style="font-size:14px;color:${AZUL_SUAVE}">${escapeHtml(c.nome)}</div>
      </td>`
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 12px;background:${CINZA_FUNDO};border-radius:12px"><tr>${colunas}</tr>
    <tr><td colspan="2" style="padding:0 18px 16px;font-family:${FONTE};font-size:14px;line-height:1.5;color:${AZUL_SUAVE}">${escapeHtml(enderecoCompleto())}</td></tr></table>
    ${htmlBotoes([{ rotulo: "Como chegar", url: ENDERECO_MAPA, secundario: true }])}`;
}

function htmlBloco(bloco: Bloco): string {
  switch (bloco.tipo) {
    case "texto":
      return htmlTexto(bloco.texto);
    case "ficha":
      return htmlFicha(bloco.linhas);
    case "botoes":
      return htmlBotoes(bloco.botoes);
    case "imagem":
      return `<img src="cid:${escapeHtml(bloco.cid)}" alt="${escapeHtml(bloco.alt)}" width="536" style="display:block;width:100%;max-width:536px;height:auto;margin:0 0 20px;border:0;border-radius:12px">`;
    case "destaque":
      return `<p style="margin:0 0 18px;padding:14px 18px;border-left:4px solid ${AZUL};background:${CINZA_FUNDO};border-radius:0 10px 10px 0;font-family:${FONTE};font-size:15px;line-height:1.55;color:${AZUL}">${formatarLinha(bloco.texto).replaceAll("\n", "<br>")}</p>`;
    case "cultos":
      return htmlCultos();
  }
}

// ---------------------------------------------------------------------------
// Rodapé
// ---------------------------------------------------------------------------

function rodapePublico(): string {
  const whatsapp = IGREJA.whatsapp[0];
  const link = (url: string, texto: string) =>
    `<a href="${escapeHtml(url)}" style="color:${AZUL};font-weight:700;text-decoration:none">${escapeHtml(texto)}</a>`;
  return `
    <p style="margin:0 0 6px">${IGREJA.cultos.map((c) => `${escapeHtml(c.dia)} ${escapeHtml(c.rotuloHorario)} · ${escapeHtml(c.nome)}`).join("<br>")}</p>
    <p style="margin:0 0 10px">${escapeHtml(enderecoCompleto())}</p>
    <p style="margin:0 0 14px">${link(linkWhatsApp(whatsapp.numero), `WhatsApp ${whatsapp.rotulo}`)} &nbsp;·&nbsp; ${link(IGREJA.instagram.url, `@${IGREJA.instagram.usuario}`)}</p>
    <p style="margin:0;color:${CINZA_TEXTO}">Prefere não receber e-mails? É só responder esta mensagem.</p>`;
}

function rodapeEquipe(): string {
  return `<p style="margin:0;color:${CINZA_TEXTO}">Aviso automático do sistema da equipe da ${escapeHtml(IGREJA.nome)}.</p>`;
}

// ---------------------------------------------------------------------------
// E-mail completo
// ---------------------------------------------------------------------------

function textoDoBloco(bloco: Bloco): string {
  switch (bloco.tipo) {
    case "texto":
    case "destaque":
      return semMarcas(bloco.texto);
    case "ficha":
      return bloco.linhas.map((l) => `${l.rotulo}: ${semMarcas(l.valor)}`).join("\n");
    case "botoes":
      return bloco.botoes.map((b) => `${b.rotulo}: ${b.url}`).join("\n");
    case "imagem":
      return "";
    case "cultos":
      return [...IGREJA.cultos.map((c) => `${c.dia}, ${c.rotuloHorario} — ${c.nome}`), enderecoCompleto()].join("\n");
  }
}

export function montarEmail(email: DadosEmail): { html: string; texto: string } {
  const corpo = email.blocos.map(htmlBloco).join("\n");
  const resumo = email.resumo ?? semMarcas(email.blocos.find((b) => b.tipo === "texto")?.texto ?? "").slice(0, 140);

  const html = `<!DOCTYPE html>
<html lang="pt-BR"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<title>${escapeHtml(email.titulo)}</title>
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;600;700;800&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:${CINZA_FUNDO}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(resumo)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CINZA_FUNDO}">
<tr><td align="center" style="padding:28px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:18px;overflow:hidden">
    <tr><td style="padding:26px 32px 22px;background:#ffffff">
      <img src="cid:${CID_LOGO}" width="170" height="56" alt="${escapeHtml(IGREJA.nome)}" style="display:block;border:0;width:170px;height:auto">
    </td></tr>
    <tr><td style="padding:30px 32px 32px;background:${AZUL}">
      <div style="font-family:${FONTE};font-size:12px;letter-spacing:0.18em;text-transform:uppercase;color:#aab2cc;font-weight:700;margin-bottom:10px">${escapeHtml(email.selo)}</div>
      <div style="font-family:${FONTE};font-size:27px;line-height:1.25;color:#ffffff;font-weight:800">${escapeHtml(email.titulo)}</div>
    </td></tr>
    <tr><td style="padding:30px 32px 18px">
      ${corpo}
    </td></tr>
  </table>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
    <tr><td style="padding:22px 32px 8px;font-family:${FONTE};font-size:13px;line-height:1.6;color:${AZUL_SUAVE};text-align:center">
      <p style="margin:0 0 8px;font-weight:800;color:${AZUL};letter-spacing:0.04em">${escapeHtml(IGREJA.nome)}</p>
      ${email.publico ? rodapePublico() : rodapeEquipe()}
    </td></tr>
  </table>
</td></tr>
</table>
</body></html>`;

  const texto = [
    email.titulo,
    "",
    ...email.blocos.map(textoDoBloco).filter(Boolean).flatMap((t) => [t, ""]),
    "—",
    IGREJA.nome,
    enderecoCompleto(),
    ...(email.publico ? ["", "Prefere não receber e-mails? É só responder esta mensagem."] : []),
  ].join("\n");

  return { html, texto };
}
