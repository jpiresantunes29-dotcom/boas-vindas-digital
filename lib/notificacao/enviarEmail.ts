import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { Resend } from "resend";
import { enderecoCompleto, IGREJA } from "@/lib/config/igreja";
import { LOGO_EMAIL, LOGO_EMAIL_BASE64 } from "@/lib/notificacao/logoEmail";
import {
  AVISO_RECORRENTE,
  formatarCelular,
  linkWhatsAppVisitante,
  montarFichaVisitante,
} from "@/lib/notificacao/fichaVisitante";
import type { VisitanteValidado } from "@/lib/validacao/visitanteSchema";

/**
 * E-mails do sistema. Dois caminhos, nesta ordem:
 *
 * 1. Gmail da igreja (GMAIL_USUARIO + GMAIL_SENHA_APP): o e-mail sai de uma
 *    conta real, assinada pelo Google, e chega na caixa principal. Gratuito.
 * 2. Resend (RESEND_API_KEY): reserva. Sem domínio próprio verificado, o
 *    remetente é o de testes (onboarding@resend.dev) e costuma cair no spam.
 *
 * Tudo aqui é best-effort: falha vira log, nunca exceção para quem chamou.
 */

// ---------------------------------------------------------------------------
// Configuração
// ---------------------------------------------------------------------------

const REMETENTE_PADRAO = "onboarding@resend.dev";
const ID_LOGO = "logo-igreja";

/** Lê uma variável de ambiente sem espaços nas pontas; vazia vira `undefined`. */
function lerEnv(nome: string): string | undefined {
  const valor = process.env[nome]?.trim();
  return valor ? valor : undefined;
}

const FORMATO_EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/;

/**
 * Lê os e-mails de uma variável de ambiente, tolerando erros comuns ao colar
 * o valor no painel da Vercel: aspas, "mailto:", "Nome <email>", espaços e
 * vários endereços separados por vírgula ou ponto e vírgula. Valores que
 * continuam inválidos são descartados com um aviso no log que diz qual
 * variável corrigir.
 */
export function lerEmails(nome: string): string[] {
  const bruto = lerEnv(nome);
  if (!bruto) return [];

  const validos: string[] = [];
  for (const parte of bruto.split(/[,;\n]+/)) {
    const limpo = parte
      .trim()
      .replace(/^.*<([^>]*)>.*$/, "$1") // "Nome <email>" → "email"
      .replace(/^["']+|["']+$/g, "")
      .replace(/^mailto:/i, "")
      .trim()
      .toLowerCase();
    if (!limpo) continue;
    if (FORMATO_EMAIL.test(limpo)) {
      validos.push(limpo);
    } else {
      console.error(
        `[E-mail] ${nome} não contém um e-mail válido (valor com ${limpo.length} caracteres${
          limpo.includes("@") ? "" : ", sem @"
        }). Corrija o valor na Vercel e faça o Redeploy.`
      );
    }
  }
  return validos;
}

/** "pastor@exemplo.com" → "p***@exemplo.com" — identifica sem expor no log. */
export function mascararEmail(endereco: string): string {
  const [usuario, dominio] = endereco.split("@");
  if (!dominio) return "***";
  return `${usuario.slice(0, 1)}***@${dominio}`;
}

function destinatariosDaIgreja(): string[] {
  return [...new Set([...lerEmails("NOTIFICACAO_EMAIL_PRINCIPAL"), ...lerEmails("NOTIFICACAO_EMAIL_ADMIN")])];
}

function escapeHtml(valor: string): string {
  return valor
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// ---------------------------------------------------------------------------
// Moldura: logo, cores da igreja e rodapé
// ---------------------------------------------------------------------------

/** Mesmo visual em todo e-mail. `conteudo` já vem escapado. */
function moldura(titulo: string, conteudo: string): string {
  return `<!DOCTYPE html>
<html lang="pt-BR"><body style="margin:0;padding:0;background:#faf7f0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf7f0">
<tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;border:1px solid #e8e2d2">
    <tr><td align="center" style="padding:28px 24px 8px">
      <img src="cid:${ID_LOGO}" width="${LOGO_EMAIL.largura}" height="${LOGO_EMAIL.altura}" alt="${escapeHtml(IGREJA.nome)}" style="display:block;border:0">
    </td></tr>
    <tr><td style="padding:8px 28px 4px;font-family:Georgia,'Times New Roman',serif;font-size:22px;color:#16213e;font-weight:bold">
      ${escapeHtml(titulo)}
    </td></tr>
    <tr><td style="padding:8px 28px 24px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#16213e">
      ${conteudo}
    </td></tr>
  </table>
  <p style="max-width:560px;margin:16px auto 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#6b7280;text-align:center">
    ${escapeHtml(IGREJA.nome)} · ${escapeHtml(enderecoCompleto())}<br>
    Mensagem automática do sistema de visitantes da igreja.
  </p>
</td></tr>
</table>
</body></html>`;
}

const LOGO_ANEXO = {
  filename: "logo-alianca-crista.png",
  content: Buffer.from(LOGO_EMAIL_BASE64, "base64"),
  contentType: "image/png",
  cid: ID_LOGO,
};

// ---------------------------------------------------------------------------
// Envio (Gmail da igreja, ou Resend como reserva)
// ---------------------------------------------------------------------------

type Mensagem = {
  para: string;
  assunto: string;
  html: string;
  /** Versão só texto: ajuda a não cair no spam e serve a quem lê sem imagens. */
  texto: string;
  anexos?: { filename: string; content: Buffer; contentType: string }[];
};

let transporteGmail: Transporter | null = null;

function gmail(): Transporter | null {
  const usuario = lerEnv("GMAIL_USUARIO");
  const senha = lerEnv("GMAIL_SENHA_APP")?.replace(/\s+/g, "");
  if (!usuario || !senha) return null;
  transporteGmail ??= nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: usuario, pass: senha },
  });
  return transporteGmail;
}

/** Devolve `true` se o e-mail foi aceito. Nunca lança. */
async function enviar(mensagem: Mensagem): Promise<boolean> {
  const destino = mascararEmail(mensagem.para);
  const transporte = gmail();

  if (transporte) {
    try {
      await transporte.sendMail({
        from: { name: IGREJA.nome, address: lerEnv("GMAIL_USUARIO")! },
        to: mensagem.para,
        subject: mensagem.assunto,
        html: mensagem.html,
        text: mensagem.texto,
        attachments: [LOGO_ANEXO, ...(mensagem.anexos ?? [])],
      });
      console.info(`[E-mail] Enviado pelo Gmail para ${destino}.`);
      return true;
    } catch (erro) {
      console.error(`[E-mail] Gmail recusou o envio para ${destino}; tentando o Resend.`, erro);
    }
  }

  const apiKey = lerEnv("RESEND_API_KEY");
  if (!apiKey) {
    console.error("[E-mail] Nada configurado para enviar: falta GMAIL_USUARIO/GMAIL_SENHA_APP ou RESEND_API_KEY.");
    return false;
  }
  // `||` e não `??`: uma variável criada vazia na Vercel chega como "".
  const remetente = lerEnv("RESEND_EMAIL_REMETENTE") || REMETENTE_PADRAO;
  try {
    // O SDK do Resend não lança em erro da API: devolve `{ data, error }`.
    const { data, error } = await new Resend(apiKey).emails.send({
      from: `${IGREJA.nome} <${remetente.replace(/^.*<([^>]*)>.*$/, "$1")}>`,
      to: [mensagem.para],
      subject: mensagem.assunto,
      html: mensagem.html,
      text: mensagem.texto,
      attachments: [
        { filename: LOGO_ANEXO.filename, content: LOGO_ANEXO.content, contentId: ID_LOGO },
        ...(mensagem.anexos ?? []).map((a) => ({ filename: a.filename, content: a.content })),
      ],
    });
    if (error) {
      console.error(`[E-mail] Falha ao enviar para ${destino} (remetente ${remetente}):`, error);
      return false;
    }
    console.info(`[E-mail] Enviado para ${destino} (id ${data?.id ?? "?"}).`);
    return true;
  } catch (erro) {
    console.error(`[E-mail] Falha ao enviar para ${destino}:`, erro);
    return false;
  }
}

/** Um envio por destinatário: se um endereço for recusado, os outros recebem. */
async function enviarParaIgreja(montar: (para: string) => Omit<Mensagem, "para">): Promise<number> {
  const destinatarios = destinatariosDaIgreja();
  if (destinatarios.length === 0) {
    console.error("[E-mail] Nenhum e-mail válido em NOTIFICACAO_EMAIL_PRINCIPAL / NOTIFICACAO_EMAIL_ADMIN.");
    return 0;
  }
  const resultados = await Promise.all(destinatarios.map((para) => enviar({ para, ...montar(para) })));
  return resultados.filter(Boolean).length;
}

// ---------------------------------------------------------------------------
// Ficha do novo visitante
// ---------------------------------------------------------------------------

function fichaHtml(dados: VisitanteValidado, recorrente: boolean): string {
  const linhas = montarFichaVisitante(dados).map(({ rotulo, valor: bruto, link }) => {
    const valor = rotulo === "Celular" ? formatarCelular(bruto) : bruto;
    const conteudo = link
      ? `<a href="${escapeHtml(link)}" style="color:#16213e">${escapeHtml(valor)}</a>`
      : escapeHtml(valor);
    return `<p style="margin:0 0 8px"><strong>${escapeHtml(rotulo)}:</strong> ${conteudo}</p>`;
  });
  if (recorrente) {
    linhas.push(
      `<p style="margin:12px 0 0;padding:10px 12px;background:#f3e3b0;border-radius:8px;color:#6b4e05"><strong>⟳ ${AVISO_RECORRENTE}</strong></p>`
    );
  }
  const botao = `<p style="margin:20px 0 0"><a href="${escapeHtml(linkWhatsAppVisitante(dados.celular))}"
    style="display:inline-block;padding:12px 20px;background:#dcae45;color:#16213e;border-radius:10px;font-weight:bold;text-decoration:none">
    Falar com ${escapeHtml(dados.nome.split(/\s+/)[0])} no WhatsApp</a></p>`;
  return moldura(recorrente ? "Visitante voltou" : "Novo visitante", linhas.join("\n") + botao);
}

function fichaTexto(dados: VisitanteValidado, recorrente: boolean): string {
  return [
    recorrente ? "Visitante voltou" : "Novo visitante",
    "",
    ...montarFichaVisitante(dados).map(
      ({ rotulo, valor }) => `${rotulo}: ${rotulo === "Celular" ? formatarCelular(valor) : valor}`
    ),
    ...(recorrente ? ["", AVISO_RECORRENTE] : []),
    "",
    `Falar no WhatsApp: ${linkWhatsAppVisitante(dados.celular)}`,
    "",
    `${IGREJA.nome} · ${enderecoCompleto()}`,
  ].join("\n");
}

/** Avisa a igreja por e-mail a cada cadastro de visitante. */
export async function notificarNovoVisitante(dados: VisitanteValidado, recorrente: boolean): Promise<void> {
  const assunto = recorrente ? `Visitante recorrente: ${dados.nome}` : `Novo visitante: ${dados.nome}`;
  await enviarParaIgreja(() => ({
    assunto,
    html: fichaHtml(dados, recorrente),
    texto: fichaTexto(dados, recorrente),
  }));
}

// ---------------------------------------------------------------------------
// Cópia de segurança semanal
// ---------------------------------------------------------------------------

/**
 * Manda a cópia dos dados para os e-mails da igreja. O banco gratuito não
 * guarda cópias sozinho: assim sempre existe uma, toda semana, na caixa de
 * entrada. Devolve quantos e-mails foram aceitos.
 */
export async function enviarCopiaPorEmail(copia: string, dia: string): Promise<number> {
  const data = dia.split("-").reverse().join("/");
  return enviarParaIgreja(() => ({
    assunto: `Cópia de segurança do sistema de visitantes — ${data}`,
    html: moldura(
      "Cópia de segurança da semana",
      `<p style="margin:0 0 12px">Segue em anexo a cópia dos dados do sistema de visitantes (fichas, visitas e mensagens) de ${data}.</p>
       <p style="margin:0 0 12px">Guarde este e-mail. Se um dia o banco de dados tiver algum problema, este arquivo permite recuperar tudo.</p>
       <p style="margin:0;color:#6b7280">Senhas e fotos não vão na cópia.</p>`
    ),
    texto: `Cópia de segurança da semana (${data}) em anexo. Guarde este e-mail: ele permite recuperar os dados do sistema de visitantes. Senhas e fotos não vão na cópia.`,
    anexos: [{ filename: `copia-igreja-${dia}.json`, content: Buffer.from(copia, "utf-8"), contentType: "application/json" }],
  }));
}
