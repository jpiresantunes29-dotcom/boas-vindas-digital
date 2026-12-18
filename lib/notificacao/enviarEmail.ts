import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { Resend } from "resend";
import { IGREJA } from "@/lib/config/igreja";
import { LOGO_EMAIL_BASE64 } from "@/lib/notificacao/logoEmail";
import { CID_LOGO, montarEmail, type DadosEmail } from "@/lib/notificacao/modeloEmail";

/**
 * E-mails do sistema. Dois caminhos, nesta ordem:
 *
 * 1. Gmail (GMAIL_USUARIO + GMAIL_SENHA_APP): o e-mail sai de uma conta real,
 *    com o nome "Aliança Cristã Curitiba", e chega na caixa principal. Gratuito.
 * 2. Resend (RESEND_API_KEY): reserva. Sem domínio próprio verificado, o
 *    remetente é o de testes (onboarding@resend.dev) e costuma cair no spam.
 *
 * Tudo aqui é best-effort: falha vira log, nunca exceção para quem chamou.
 * Quando a igreja tiver o próprio e-mail, basta trocar GMAIL_USUARIO e GMAIL_SENHA_APP.
 */

// ---------------------------------------------------------------------------
// Configuração
// ---------------------------------------------------------------------------

const REMETENTE_PADRAO = "onboarding@resend.dev";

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

export function destinatariosDaIgreja(): string[] {
  return [...new Set([...lerEmails("NOTIFICACAO_EMAIL_PRINCIPAL"), ...lerEmails("NOTIFICACAO_EMAIL_ADMIN")])];
}

export function emailValido(endereco: string | null | undefined): endereco is string {
  return Boolean(endereco && FORMATO_EMAIL.test(endereco.trim()));
}

const LOGO_ANEXO = {
  filename: "logo-alianca-crista.png",
  content: Buffer.from(LOGO_EMAIL_BASE64, "base64"),
  contentType: "image/png",
  cid: CID_LOGO,
};

// ---------------------------------------------------------------------------
// Envio (Gmail da igreja, ou Resend como reserva)
// ---------------------------------------------------------------------------

export type Anexo = { filename: string; content: Buffer; contentType: string; cid?: string };

export type Mensagem = {
  para: string;
  assunto: string;
  html: string;
  /** Versão só texto: ajuda a não cair no spam e serve a quem lê sem imagens. */
  texto: string;
  /** Imagens com `cid` aparecem dentro do e-mail; as outras vão como anexo. */
  anexos?: Anexo[];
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

/** Há algum jeito de mandar e-mail configurado? */
export function emailConfigurado(): boolean {
  return Boolean((lerEnv("GMAIL_USUARIO") && lerEnv("GMAIL_SENHA_APP")) || lerEnv("RESEND_API_KEY"));
}

/** Devolve `true` se o e-mail foi aceito. Nunca lança. */
export async function enviarEmail(mensagem: Mensagem): Promise<boolean> {
  const destino = mascararEmail(mensagem.para);
  const transporte = gmail();
  const anexos = [LOGO_ANEXO, ...(mensagem.anexos ?? [])];

  if (transporte) {
    try {
      await transporte.sendMail({
        from: { name: IGREJA.nome, address: lerEnv("GMAIL_USUARIO")! },
        to: mensagem.para,
        subject: mensagem.assunto,
        html: mensagem.html,
        text: mensagem.texto,
        attachments: anexos,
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
      attachments: anexos.map((a) => ({
        filename: a.filename,
        content: a.content,
        contentType: a.contentType,
        ...(a.cid && { contentId: a.cid }),
      })),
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

/** Monta no modelo da Aliança e envia. */
export async function enviarNoModelo(
  para: string,
  assunto: string,
  email: DadosEmail,
  anexos?: Anexo[]
): Promise<boolean> {
  return enviarEmail({ para, assunto, ...montarEmail(email), anexos });
}

/** Um envio por destinatário: se um endereço for recusado, os outros recebem. */
export async function enviarParaIgreja(montar: (para: string) => Omit<Mensagem, "para">): Promise<number> {
  const destinatarios = destinatariosDaIgreja();
  if (destinatarios.length === 0) {
    console.error("[E-mail] Nenhum e-mail válido em NOTIFICACAO_EMAIL_PRINCIPAL / NOTIFICACAO_EMAIL_ADMIN.");
    return 0;
  }
  const resultados = await Promise.all(destinatarios.map((para) => enviarEmail({ para, ...montar(para) })));
  return resultados.filter(Boolean).length;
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
  const { html, texto } = montarEmail({
    selo: "Cópia de segurança",
    titulo: `Cópia dos dados de ${data}`,
    publico: false,
    blocos: [
      { tipo: "texto", texto: `Segue em anexo a cópia dos dados do sistema (fichas, visitas e mensagens) de ${data}.` },
      {
        tipo: "destaque",
        texto: "Guarde este e-mail. Se um dia o banco de dados tiver algum problema, este arquivo permite recuperar tudo.",
      },
      { tipo: "texto", texto: "Senhas e fotos não vão na cópia." },
    ],
  });
  return enviarParaIgreja(() => ({
    assunto: `Cópia de segurança do sistema — ${data}`,
    html,
    texto,
    anexos: [{ filename: `copia-igreja-${dia}.json`, content: Buffer.from(copia, "utf-8"), contentType: "application/json" }],
  }));
}
