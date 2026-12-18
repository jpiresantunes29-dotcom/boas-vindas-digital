import "server-only";
import { IGREJA } from "@/lib/config/igreja";
import { primeiroNome } from "@/lib/equipe/tipos";
import {
  COMO_CONHECEU_ROTULOS,
  ESTADO_CIVIL_ROTULOS,
  TIPO_MORADIA_ROTULOS,
  type VisitanteValidado,
} from "@/lib/validacao/visitanteSchema";
import type { SituacaoAnterior } from "@/lib/equipe/pessoas";
import {
  AVISO_RECORRENTE,
  formatarCelular,
  formatarCep,
  formatarData,
  linkWhatsAppVisitante,
  montarFichaVisitante,
  type ItemFicha,
} from "@/lib/notificacao/fichaVisitante";

/**
 * Envia notificações via WhatsApp usando Evolution API.
 *
 * Evolution API é uma solução open source que permite enviar mensagens WhatsApp.
 * Documentação: https://doc.evolution-api.com/
 *
 * Para usar, você precisa:
 * 1. Deploy a Evolution API (Docker, VPS, etc.)
 * 2. Configurar as variáveis de ambiente (EVOLUTION_API_URL, EVOLUTION_API_KEY, EVOLUTION_INSTANCE)
 *
 * O import de "server-only" garante que a chave da API nunca vá parar num
 * bundle de cliente: a build falha se este arquivo for importado por lá.
 */

/**
 * Tempo máximo de espera pela Evolution API antes de desistir do envio.
 * Generoso de propósito: o envio roda em `after()`, depois da resposta ao
 * visitante, então esperar não atrasa ninguém — e um servidor gratuito (ex.:
 * Render) que estava dormindo pode levar algumas dezenas de segundos para acordar.
 */
const TIMEOUT_MS = 25_000;

/**
 * Um servidor gratuito dormindo estoura o tempo do primeiro envio. Antes dos
 * envios do dia, este toque o acorda sem mandar mensagem nenhuma.
 */
export async function acordarWhatsApp(): Promise<void> {
  const url = process.env.EVOLUTION_API_URL;
  if (!url) return;
  try {
    await fetch(url, { signal: AbortSignal.timeout(60_000) });
  } catch {
    console.warn("[WhatsApp] A Evolution API demorou a responder.");
  }
}

/**
 * Remove caracteres especiais e formata o número para o padrão Evolution API
 * (DDI 55 + DDD + número).
 *
 * Exemplos:
 * - "(41) 99747-9889" ou "+55 41 99747-9889" → "5541997479889"
 * - "(55) 99999-8888" (DDD 55, RS) → "5555999998888"
 *
 * Não basta olhar se começa com "55": um celular de DDD 55 sem DDI também
 * começa assim. Por isso a decisão é pelo tamanho — 10 ou 11 dígitos são
 * DDD + número (sem DDI); 12 ou 13 dígitos começando com 55 já trazem o DDI.
 */
export function formatarNumeroParaEvolution(numero: string): string {
  const somenteDigitos = numero.replace(/\D/g, "");

  if (
    (somenteDigitos.length === 12 || somenteDigitos.length === 13) &&
    somenteDigitos.startsWith("55")
  ) {
    return somenteDigitos;
  }

  if (somenteDigitos.length === 10 || somenteDigitos.length === 11) {
    return `55${somenteDigitos}`;
  }

  // Fora do padrão brasileiro esperado: envia como veio e deixa a Evolution
  // API recusar — o erro é registrado no log e não bloqueia o cadastro.
  return somenteDigitos;
}

/**
 * Lê a lista de responsáveis que recebem a ficha (NOTIFICACAO_WHATSAPP_NUMERO).
 * Aceita um ou vários números separados por vírgula ou ponto e vírgula, com ou
 * sem máscara. Descarta itens vazios e números repetidos.
 */
export function lerNumerosResponsaveis(valor: string | undefined): string[] {
  const numeros = (valor ?? "")
    .split(/[,;]/)
    .map((item) => item.replace(/\D/g, ""))
    .filter((digitos) => digitos.length > 0)
    .map(formatarNumeroParaEvolution);

  return [...new Set(numeros)];
}

/**
 * Corpos de erro da Evolution API podem ecoar o número de destino (ex.: quando
 * o número não tem WhatsApp). Mascara sequências longas de dígitos para não
 * gravar telefone de visitante no log do servidor.
 */
function ocultarTelefones(texto: string): string {
  return texto.replace(/\d{8,}/g, "[número omitido]").slice(0, 500);
}

/**
 * Envia uma mensagem de texto via WhatsApp (Evolution API).
 * Best-effort: se falhar, não bloqueia o fluxo de cadastro — nunca lança,
 * sempre devolve `{ sucesso: false, erro }` em caso de problema.
 */
export type ResultadoWhatsApp = {
  sucesso: boolean;
  erro?: string;
  /** Falha passageira (servidor dormindo ou fora do ar): vale tentar de novo depois. */
  temporario?: boolean;
};

/**
 * Envia uma mensagem de texto via WhatsApp (Evolution API), numa tentativa só.
 * Nunca lança. Quem precisa que a mensagem chegue usa `enviarOuGuardar`, da
 * fila, que guarda a mensagem e tenta de novo depois.
 */
export async function enviarMensagemWhatsApp(
  numeroDestino: string,
  mensagem: string
): Promise<ResultadoWhatsApp> {
  return chamarEvolution("sendText", { number: formatarNumeroParaEvolution(numeroDestino), text: mensagem });
}

/** Envia uma imagem (JPEG em base64) com a legenda embaixo, numa tentativa só. Nunca lança. */
export async function enviarImagemWhatsApp(
  numeroDestino: string,
  imagemBase64: string,
  legenda: string
): Promise<ResultadoWhatsApp> {
  return chamarEvolution("sendMedia", {
    number: formatarNumeroParaEvolution(numeroDestino),
    mediatype: "image",
    mimetype: "image/jpeg",
    caption: legenda,
    media: imagemBase64,
    fileName: "convite.jpg",
  });
}

async function chamarEvolution(rota: "sendText" | "sendMedia", corpo: Record<string, string>): Promise<ResultadoWhatsApp> {
  const url = process.env.EVOLUTION_API_URL;
  const apiKey = process.env.EVOLUTION_API_KEY;
  const instance = process.env.EVOLUTION_INSTANCE;

  if (!url || !apiKey || !instance) {
    console.warn(
      "[WhatsApp] Variáveis Evolution API não configuradas. Pulando notificação."
    );
    return { sucesso: false, erro: "Evolution API não configurada" };
  }

  try {
    const endpoint = `${url.replace(/\/+$/, "")}/message/${rota}/${encodeURIComponent(instance)}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // A Evolution API autentica pelo header `apikey`, não por Bearer token.
        apikey: apiKey,
      },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!res.ok) {
      const erro = await res.text();
      console.error(`[WhatsApp] Erro ${res.status}: ${ocultarTelefones(erro)}`);
      // 5xx: servidor ligando ou com problema passageiro. 4xx: pedido recusado.
      return { sucesso: false, erro: `HTTP ${res.status}`, temporario: res.status >= 500 };
    }

    // Sem o número no log: telefone é dado pessoal (LGPD).
    console.log("[WhatsApp] Mensagem enviada com sucesso.");
    return { sucesso: true };
  } catch (err) {
    let mensagemErro = err instanceof Error ? err.message : "Erro desconhecido";
    if (err instanceof Error && err.name === "TimeoutError") {
      mensagemErro = `Tempo esgotado (${TIMEOUT_MS} ms) aguardando a Evolution API`;
    }
    console.error(`[WhatsApp] Erro ao enviar: ${mensagemErro}`);
    // Sem resposta ou rede caída: quase sempre o servidor gratuito dormindo.
    return { sucesso: false, erro: mensagemErro, temporario: true };
  }
}

/** Texto de confirmação para o visitante que aceitou receber WhatsApp. */
export function montarMensagemVisitante(nome: string): string {
  return [
    `Oi, ${primeiroNome(nome)}! 👋`,
    "",
    `Que alegria ter você com a gente na ${IGREJA.nome}! Recebemos a sua ficha direitinho.`,
    "",
    "Nos próximos dias, alguém da nossa equipe vai falar com você por aqui, para te conhecer melhor e saber como podemos caminhar juntos.",
    "",
    "Que Deus te abençoe! 🙏",
  ].join("\n");
}

/** Texto do aviso ao responsável, com a formatação do WhatsApp (*negrito*). */
export function montarMensagemResponsavel(
  dados: VisitanteValidado,
  recorrente: boolean,
  agora: Date = new Date()
): string {
  // O servidor (Vercel) roda em UTC: sem o fuso explícito, um cadastro feito
  // às 20h de domingo apareceria como 23h no aviso.
  const data = agora.toLocaleDateString("pt-BR", { timeZone: IGREJA.fusoHorario });
  const hora = agora.toLocaleTimeString("pt-BR", {
    timeZone: IGREJA.fusoHorario,
    hour: "2-digit",
    minute: "2-digit",
  });

  const linhas = montarFichaVisitante(dados).map(({ rotulo, valor }) =>
    rotulo === "Celular"
      ? `*${rotulo}:* ${formatarCelular(valor)}`
      : rotulo === "Pedido de oração"
        ? `*${rotulo}:*\n${valor}`
        : `*${rotulo}:* ${valor}`
  );

  return [
    `📋 *${recorrente ? "Visitante recorrente" : "Novo visitante"}* — ${data} às ${hora}`,
    "",
    ...linhas,
    ...(recorrente ? ["", `⟳ ${AVISO_RECORRENTE}`] : []),
    "",
    `💬 Falar com ${primeiroNome(dados.nome)} no WhatsApp: ${linkWhatsAppVisitante(dados.celular)}`,
  ].join("\n");
}

// ---------------------------------------------------------------------------
// Cadastro de membro
// ---------------------------------------------------------------------------

export type FichaMembro = {
  nome: string;
  celular: string;
  data_nascimento: string | null;
  sexo?: "masculino" | "feminino" | null;
  cep?: string | null;
  endereco?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  email?: string | null;
  estado_civil?: keyof typeof ESTADO_CIVIL_ROTULOS | null;
  tipo_moradia?: keyof typeof TIPO_MORADIA_ROTULOS | null;
  como_conheceu?: keyof typeof COMO_CONHECEU_ROTULOS | null;
  como_conheceu_outro?: string | null;
  convidado_por?: string | null;
  pedido_oracao?: string | null;
  quer_visita?: boolean;
};

/** Confirmação para quem preencheu o cadastro de membro. */
export function montarMensagemMembro(nome: string): string {
  return [
    `Oi, ${primeiroNome(nome)}! 👋`,
    "",
    `Recebemos o seu cadastro de membro da ${IGREJA.nome}. Obrigado por separar um tempinho para isso!`,
    "",
    "Com o seu contato certinho, a gente consegue te avisar dos cultos e das novidades da igreja por aqui.",
    "",
    "Que Deus te abençoe! 🙏",
  ].join("\n");
}

const TITULO_MEMBRO: Record<SituacaoAnterior, string> = {
  nova: "Novo membro cadastrado",
  visitante: "Visitante agora é membro",
  membro: "Membro enviou o cadastro de novo",
};

/** Ficha do membro (rótulo + valor), a mesma no WhatsApp e no e-mail. */
export function fichaMembro(membro: FichaMembro): ItemFicha[] {
  const endereco = [
    [membro.endereco, membro.numero].filter(Boolean).join(", "),
    membro.complemento,
    membro.bairro,
    membro.cidade,
    membro.cep && `CEP ${formatarCep(membro.cep)}`,
  ]
    .filter(Boolean)
    .join(", ");
  const sexo = membro.sexo === "masculino" ? "Masculino" : membro.sexo === "feminino" ? "Feminino" : null;
  const comoConheceu =
    membro.como_conheceu &&
    (membro.como_conheceu === "outro" && membro.como_conheceu_outro
      ? `Outro — ${membro.como_conheceu_outro}`
      : COMO_CONHECEU_ROTULOS[membro.como_conheceu]);

  const itens: [string, string | null | undefined | false, string?][] = [
    ["Nome", membro.nome.trim()],
    ["Celular", formatarCelular(membro.celular), linkWhatsAppVisitante(membro.celular)],
    ["E-mail", membro.email, membro.email ? `mailto:${membro.email}` : undefined],
    ["Sexo", sexo],
    ["Estado civil", membro.estado_civil && ESTADO_CIVIL_ROTULOS[membro.estado_civil]],
    ["Data de nascimento", membro.data_nascimento && formatarData(membro.data_nascimento)],
    ["Endereço", endereco],
    ["Tipo de moradia", membro.tipo_moradia && TIPO_MORADIA_ROTULOS[membro.tipo_moradia]],
    ["Como conheceu a igreja", comoConheceu],
    ["Convidado por", membro.convidado_por],
    ["Gostaria de", membro.quer_visita && "Receber visita"],
    ["Pedido de oração", membro.pedido_oracao],
  ];
  return itens.filter(([, valor]) => valor).map(([rotulo, valor, link]) => ({ rotulo, valor: valor as string, link }));
}

export const TITULO_FICHA_MEMBRO = TITULO_MEMBRO;
export const AVISO_VIROU_MEMBRO = "Já tinha ficha como visitante; agora a ficha está como membro.";

/** Ficha do membro para os responsáveis, em lista, como a do visitante. */
export function montarMensagemResponsavelMembro(
  membro: FichaMembro,
  antes: SituacaoAnterior,
  agora: Date = new Date()
): string {
  const data = agora.toLocaleDateString("pt-BR", { timeZone: IGREJA.fusoHorario });
  const hora = agora.toLocaleTimeString("pt-BR", {
    timeZone: IGREJA.fusoHorario,
    hour: "2-digit",
    minute: "2-digit",
  });
  const linhas = fichaMembro(membro).map(({ rotulo, valor }) =>
    rotulo === "Pedido de oração" ? `*${rotulo}:*\n${valor}` : `*${rotulo}:* ${valor}`
  );

  return [
    `📋 *${TITULO_MEMBRO[antes]}* — ${data} às ${hora}`,
    "",
    ...linhas,
    ...(antes === "visitante" ? ["", `⟳ ${AVISO_VIROU_MEMBRO}`] : []),
    "",
    `💬 Falar com ${primeiroNome(membro.nome)} no WhatsApp: ${linkWhatsAppVisitante(membro.celular)}`,
  ].join("\n");
}
