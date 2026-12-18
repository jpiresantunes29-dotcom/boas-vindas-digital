import "server-only";
import { IGREJA } from "@/lib/config/igreja";
import { primeiroNome } from "@/lib/equipe/tipos";
import type { VisitanteValidado } from "@/lib/validacao/visitanteSchema";
import {
  enderecoCompletoVisitante,
  formatarCelular,
  formatarData,
  linkWhatsAppVisitante,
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
    const numero = formatarNumeroParaEvolution(numeroDestino);
    const endpoint = `${url.replace(/\/+$/, "")}/message/sendText/${encodeURIComponent(instance)}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // A Evolution API autentica pelo header `apikey`, não por Bearer token.
        apikey: apiKey,
      },
      body: JSON.stringify({
        number: numero,
        text: mensagem,
      }),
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

// ---------------------------------------------------------------------------
// Ficha do visitante contada em forma de conversa (WhatsApp dos responsáveis)
// ---------------------------------------------------------------------------

const ESTADO_CIVIL_FALADO: Record<NonNullable<VisitanteValidado["estadoCivil"]>, [string, string, string]> = {
  solteiro: ["solteira", "solteiro", "solteiro(a)"],
  namorando: ["namorando", "namorando", "namorando"],
  casado: ["casada", "casado", "casado(a)"],
  viuvo: ["viúva", "viúvo", "viúvo(a)"],
  divorciado: ["divorciada", "divorciado", "divorciado(a)"],
};

const MORADIA_FALADA: Record<NonNullable<VisitanteValidado["tipoMoradia"]>, string> = {
  casa: "numa casa",
  apartamento: "num apartamento",
  condominio: "num condomínio",
};

const COMO_CONHECEU_FALADO: Record<Exclude<NonNullable<VisitanteValidado["comoConheceu"]>, "convite" | "outro">, string> = {
  redes_sociais: "pelas redes sociais",
  internet: "pela internet",
};

function juntarComE(partes: string[]): string {
  return partes.length <= 1 ? (partes[0] ?? "") : `${partes.slice(0, -1).join(", ")} e ${partes.at(-1)}`;
}

function idadeEm(nascimento: string, hoje: string): number {
  const anos = Number(hoje.slice(0, 4)) - Number(nascimento.slice(0, 4));
  return hoje.slice(5) < nascimento.slice(5) ? anos - 1 : anos;
}

/** Texto do aviso ao responsável, com a formatação do WhatsApp (*negrito*), em tom de conversa. */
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
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: IGREJA.fusoHorario }).format(agora);
  const nome = primeiroNome(dados.nome);
  const genero = dados.sexo === "feminino" ? 0 : dados.sexo === "masculino" ? 1 : 2;
  const paragrafos: string[] = [];

  paragrafos.push(
    recorrente
      ? `Oi! 👋 *${dados.nome}* visitou a igreja de novo e preencheu a ficha no dia ${data}, às ${hora}. Esse celular já apareceu num cadastro anterior, então não é a primeira vez que a gente se encontra.`
      : `Oi! 👋 *${dados.nome}* visitou a igreja e preencheu a ficha no dia ${data}, às ${hora}.`
  );

  const sobre: string[] = [];
  if (dados.dataNascimento) {
    sobre.push(`tem ${idadeEm(dados.dataNascimento, hoje)} anos (nasceu em ${formatarData(dados.dataNascimento)})`);
  }
  if (dados.estadoCivil) sobre.push(`está ${ESTADO_CIVIL_FALADO[dados.estadoCivil][genero]}`);
  const endereco = enderecoCompletoVisitante(dados);
  if (endereco) {
    sobre.push(`mora ${dados.tipoMoradia ? `${MORADIA_FALADA[dados.tipoMoradia]} ` : ""}na ${endereco}`);
  }
  if (sobre.length) paragrafos.push(`${nome} ${juntarComE(sobre)}.`);

  const igreja: string[] = [];
  if (dados.comoConheceu === "convite") {
    igreja.push(`Conheceu a igreja por convite${dados.convidadoPor ? ` de ${dados.convidadoPor}` : ""}.`);
  } else if (dados.comoConheceu === "outro") {
    igreja.push(
      dados.comoConheceuOutro
        ? `Contou que conheceu a igreja assim: "${dados.comoConheceuOutro}".`
        : "Conheceu a igreja de outro jeito."
    );
  } else if (dados.comoConheceu) {
    igreja.push(`Conheceu a igreja ${COMO_CONHECEU_FALADO[dados.comoConheceu]}.`);
  }
  if (dados.outraIgreja) igreja.push(`Sobre pertencer a outra igreja, respondeu: "${dados.outraIgreja}".`);
  if (igreja.length) paragrafos.push(igreja.join(" "));

  if (dados.desejaSeUnir && dados.desejaReceberVisita) {
    paragrafos.push(`${nome} quer se unir à igreja e gostaria de receber uma visita 🏠`);
  } else if (dados.desejaSeUnir) {
    paragrafos.push(`${nome} quer se unir à igreja 🙌`);
  } else if (dados.desejaReceberVisita) {
    paragrafos.push(`${nome} gostaria de receber uma visita 🏠`);
  }

  if (dados.pedidoOracao) paragrafos.push(`Deixou este pedido de oração 🙏\n_${dados.pedidoOracao}_`);

  paragrafos.push(
    [
      `Para falar com ${nome}, o celular é ${formatarCelular(dados.celular)}${dados.email ? ` e o e-mail é ${dados.email}` : ""}.`,
      `💬 Toque aqui para abrir a conversa no WhatsApp: ${linkWhatsAppVisitante(dados.celular)}`,
    ].join("\n")
  );

  return paragrafos.join("\n\n");
}
