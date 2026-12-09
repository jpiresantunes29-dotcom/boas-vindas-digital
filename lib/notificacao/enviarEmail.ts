import "server-only";
import { Resend } from "resend";
import type { VisitanteValidado } from "@/lib/validacao/visitanteSchema";
import { AVISO_RECORRENTE, montarFichaVisitante } from "@/lib/notificacao/fichaVisitante";

function montarHtml(dados: VisitanteValidado, recorrente: boolean): string {
  const linhas = montarFichaVisitante(dados).map(({ rotulo, valor, link }) => {
    const conteudo = link
      ? `<a href="${escapeHtml(link)}">${escapeHtml(valor)}</a>`
      : escapeHtml(valor);
    return `<p><strong>${escapeHtml(rotulo)}:</strong> ${conteudo}</p>`;
  });

  if (recorrente)
    linhas.push(`<p style="color:#946A08"><strong>⟳ ${AVISO_RECORRENTE}</strong></p>`);

  return `<div style="font-family:Arial,sans-serif;font-size:15px;color:#16213E;line-height:1.6">
    <h2 style="margin-bottom:4px">Novo cadastro de visitante</h2>
    ${linhas.join("\n")}
  </div>`;
}

function escapeHtml(valor: string): string {
  return valor
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Notifica os responsáveis por e-mail. Best-effort (RF15/RN07): qualquer
 * falha aqui é registrada no log do servidor, nunca propagada para quem
 * chamou — o cadastro no banco já está concluído e não deve ser desfeito
 * nem sinalizado como erro por causa de um problema no envio do aviso.
 */
export async function notificarNovoVisitante(
  dados: VisitanteValidado,
  recorrente: boolean
): Promise<void> {
  const apiKey = lerEnv("RESEND_API_KEY");
  // `||` e não `??`: uma variável criada vazia na Vercel chega como "" e
  // derrubaria o envio com um remetente em branco.
  const remetente = lerEnv("RESEND_EMAIL_REMETENTE") || REMETENTE_PADRAO;
  const destinatarios = [
    ...new Set([
      ...lerEmails("NOTIFICACAO_EMAIL_PRINCIPAL"),
      ...lerEmails("NOTIFICACAO_EMAIL_ADMIN"),
    ]),
  ];

  if (!apiKey || destinatarios.length === 0) {
    console.error(
      "[E-mail] Notificação não enviada: RESEND_API_KEY ausente ou nenhum e-mail válido em NOTIFICACAO_EMAIL_PRINCIPAL / NOTIFICACAO_EMAIL_ADMIN."
    );
    return;
  }

  const resend = new Resend(apiKey);
  const assunto = recorrente
    ? `Visitante recorrente: ${dados.nome}`
    : `Novo visitante: ${dados.nome}`;
  const html = montarHtml(dados, recorrente);

  // Um envio por destinatário: se um endereço for recusado (ex.: o domínio de
  // testes resend.dev só entrega para o e-mail dono da conta), os outros
  // continuam recebendo.
  await Promise.all(
    destinatarios.map(async (destinatario) => {
      try {
        // O SDK do Resend não lança exceção em erro da API (chave inválida,
        // remetente não verificado, cota estourada...): devolve `{ data, error }`.
        const { data, error } = await resend.emails.send({
          from: remetente,
          to: [destinatario],
          subject: assunto,
          html,
        });

        if (error) {
          console.error(
            `[E-mail] Falha ao enviar para ${mascararEmail(destinatario)} (remetente ${remetente}):`,
            error
          );
          return;
        }
        console.info(
          `[E-mail] Aviso enviado para ${mascararEmail(destinatario)} (id ${data?.id ?? "?"}).`
        );
      } catch (erro) {
        // Falhas de rede ou inesperadas do SDK.
        console.error(`[E-mail] Falha ao enviar para ${mascararEmail(destinatario)}:`, erro);
      }
    })
  );
}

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
 * variável corrigir (o Resend recusaria o envio inteiro com erro 422).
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

// ---------------------------------------------------------------------------
// Cópia de segurança semanal por e-mail
// ---------------------------------------------------------------------------

/**
 * Manda a cópia dos dados para os e-mails da igreja. O banco gratuito não
 * guarda cópias sozinho: assim sempre existe uma, toda semana, na caixa de
 * entrada. Devolve quantos e-mails foram aceitos.
 */
export async function enviarCopiaPorEmail(copia: string, dia: string): Promise<number> {
  const apiKey = lerEnv("RESEND_API_KEY");
  const remetente = lerEnv("RESEND_EMAIL_REMETENTE") || REMETENTE_PADRAO;
  const destinatarios = [
    ...new Set([...lerEmails("NOTIFICACAO_EMAIL_PRINCIPAL"), ...lerEmails("NOTIFICACAO_EMAIL_ADMIN")]),
  ];
  if (!apiKey || destinatarios.length === 0) {
    console.error("[E-mail] Cópia semanal não enviada: falta RESEND_API_KEY ou e-mail de destino.");
    return 0;
  }

  const resend = new Resend(apiKey);
  let aceitos = 0;
  for (const destinatario of destinatarios) {
    try {
      const { error } = await resend.emails.send({
        from: remetente,
        to: [destinatario],
        subject: `Cópia de segurança do sistema de visitantes — ${dia.split("-").reverse().join("/")}`,
        html: `<div style="font-family:Arial,sans-serif;font-size:15px;color:#16213E;line-height:1.6">
          <p>Segue a cópia semanal dos dados do sistema de visitantes (fichas, visitas e mensagens).</p>
          <p>Guarde este e-mail. Se um dia o banco de dados tiver algum problema, este arquivo permite recuperar tudo.</p>
          <p style="color:#666">Senhas e fotos não vão na cópia.</p>
        </div>`,
        attachments: [{ filename: `copia-igreja-${dia}.json`, content: Buffer.from(copia, "utf-8") }],
      });
      if (error) console.error(`[E-mail] Cópia recusada para ${mascararEmail(destinatario)}:`, error);
      else aceitos++;
    } catch (erro) {
      console.error(`[E-mail] Falha ao mandar a cópia para ${mascararEmail(destinatario)}:`, erro);
    }
  }
  return aceitos;
}
