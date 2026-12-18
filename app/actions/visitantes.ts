"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { visitanteSchema, type VisitanteInput, type VisitanteValidado } from "@/lib/validacao/visitanteSchema";
import { convidarCasais, criarPedido, pedidoEmAndamento } from "@/lib/equipe/pedidos";
import { acharPessoa } from "@/lib/equipe/pessoas";
import { enderecoDaPessoa } from "@/lib/equipe/tipos";
import { obterVisita } from "@/lib/equipe/visitas";
import { criarClienteSupabaseAdmin } from "@/lib/supabase/client";
import { boasVindasPorEmail, notificarNovoVisitante } from "@/lib/notificacao/emailsDoSistema";
import { notificarResponsavel, notificarVisitante } from "@/lib/notificacao/filaWhatsApp";
import {
  lerNumerosResponsaveis,
} from "@/lib/notificacao/enviarWhatsApp";
import { pareceBot } from "@/lib/seguranca/honeypot";
import { excedeuLimite } from "@/lib/seguranca/rateLimit";

export type ResultadoCadastro =
  | { ok: true; nome: string; recorrente: boolean }
  | {
      ok: false;
      erro: string;
      camposInvalidos?: Partial<Record<string, string>>;
    };

/** Colunas das migrations 0003, 0004 e 0011, que podem ainda não existir no banco. */
const COLUNAS_NOVAS = [
  "cep",
  "aceita_whatsapp",
  "consentimento_privacidade_em",
  "aceita_mensagens",
  "como_conheceu_outro",
] as const;

const MENSAGEM_ERRO_GENERICA =
  "Não conseguimos enviar agora. Seus dados continuam aqui — toque em enviar de novo.";

/**
 * IP do visitante para o limitador de taxa. Na Vercel, `x-real-ip` é
 * preenchido pela própria plataforma com o IP de quem fez a requisição;
 * `x-forwarded-for` fica como alternativa (o primeiro valor da lista é o
 * cliente original, os seguintes são proxies intermediários).
 */
async function obterIp(): Promise<string> {
  const cabecalhos = await headers();
  const ipReal = cabecalhos.get("x-real-ip")?.trim();
  if (ipReal) return ipReal;
  const encaminhado = cabecalhos.get("x-forwarded-for");
  return encaminhado?.split(",")[0]?.trim() || "desconhecido";
}

export async function cadastrarVisitante(dados: VisitanteInput): Promise<ResultadoCadastro> {
  const ip = await obterIp();
  if (excedeuLimite(ip)) {
    return {
      ok: false,
      erro: "Muitas tentativas em pouco tempo. Espere um minuto e tente de novo.",
    };
  }

  if (pareceBot(dados.empresa)) {
    // Resposta genérica — não revela ao remetente que o honeypot foi detectado.
    return { ok: false, erro: MENSAGEM_ERRO_GENERICA };
  }

  const resultado = visitanteSchema.safeParse(dados);
  if (!resultado.success) {
    const camposInvalidos: Record<string, string> = {};
    for (const problema of resultado.error.issues) {
      const campo = String(problema.path[0] ?? "form");
      if (!camposInvalidos[campo]) camposInvalidos[campo] = problema.message;
    }
    return {
      ok: false,
      erro: "Alguns campos precisam de atenção.",
      camposInvalidos,
    };
  }

  const visitante = resultado.data;

  let supabase: ReturnType<typeof criarClienteSupabaseAdmin>;
  try {
    supabase = criarClienteSupabaseAdmin();
  } catch (erro) {
    console.error("Supabase não configurado:", erro);
    return { ok: false, erro: MENSAGEM_ERRO_GENERICA };
  }

  const { count, error: erroConsulta } = await supabase
    .from("visitantes")
    .select("id", { count: "exact", head: true })
    .eq("celular", visitante.celular);

  if (erroConsulta) {
    console.error("Falha ao consultar visitantes existentes:", erroConsulta);
  }
  const recorrente = (count ?? 0) > 0;

  const registro = {
    nome: visitante.nome,
    celular: visitante.celular,
    email: visitante.email || null,
    sexo: visitante.sexo ?? null,
    estado_civil: visitante.estadoCivil ?? null,
    data_nascimento: visitante.dataNascimento,
    endereco: visitante.endereco,
    numero: visitante.numero,
    complemento: visitante.complemento || null,
    tipo_moradia: visitante.tipoMoradia ?? null,
    bairro: visitante.bairro || null,
    cidade: visitante.cidade || null,
    como_conheceu: visitante.comoConheceu ?? null,
    como_conheceu_outro:
      visitante.comoConheceu === "outro" ? visitante.comoConheceuOutro || null : null,
    convidado_por: visitante.convidadoPor || null,
    outra_igreja: visitante.outraIgreja || null,
    deseja_se_unir: visitante.desejaSeUnir,
    deseja_receber_visita: visitante.desejaReceberVisita,
    pedido_oracao: visitante.pedidoOracao || null,
    cep: visitante.cep || null,
    // Não é pergunta do formulário: a igreja sempre entra em contato. Quem não
    // quiser receber avisa a equipe, que registra isso na ficha.
    aceita_whatsapp: true,
    aceita_mensagens: true,
    // O schema só aceita o envio com o aviso de privacidade marcado: registra
    // quando o consentimento foi dado (LGPD).
    consentimento_privacidade_em: new Date().toISOString(),
    recorrente,
  };

  let { error: erroInsercao } = await supabase.from("visitantes").insert(registro);

  // Banco sem as migrations mais novas: o PostgREST responde PGRST204 quando
  // uma coluna não existe. Em vez de perder o cadastro, grava sem elas.
  if (erroInsercao?.code === "PGRST204") {
    console.error(
      "Colunas ausentes no Supabase — rode as migrations 0003 e 0004. Gravando sem elas.",
      erroInsercao.message
    );
    const registroLegado: Record<string, unknown> = { ...registro };
    // Se só falta uma coluna das migrations 0004 ou 0011, as da 0003 (consentimento) continuam sendo gravadas.
    const colunaIsolada = (["aceita_mensagens", "como_conheceu_outro"] as const).find((coluna) =>
      erroInsercao?.message.includes(coluna)
    );
    for (const coluna of colunaIsolada ? [colunaIsolada] : COLUNAS_NOVAS) {
      delete registroLegado[coluna];
    }
    ({ error: erroInsercao } = await supabase.from("visitantes").insert(registroLegado));
    // O PostgREST aponta uma coluna por vez: se ainda faltar outra, tira todas as novas.
    if (erroInsercao?.code === "PGRST204") {
      for (const coluna of COLUNAS_NOVAS) delete registroLegado[coluna];
      ({ error: erroInsercao } = await supabase.from("visitantes").insert(registroLegado));
    }
  }

  if (erroInsercao) {
    console.error("Falha ao gravar visitante:", erroInsercao);
    return { ok: false, erro: MENSAGEM_ERRO_GENERICA };
  }

  // Best-effort: falha no envio de notificações não deve reverter nem sinalizar
  // erro no cadastro, que já foi concluído com sucesso (RF15 / RN07).
  //
  // `after()` agenda os envios para depois da resposta e mantém a função viva
  // até terminarem. Uma Promise solta (sem await) depois do return pode ser
  // congelada junto com a função serverless na Vercel, e a mensagem se perde.
  // Cada envio é independente: `allSettled` garante que a falha de um não
  // impede os outros.
  after(async () => {
    const envios: Promise<void>[] = [notificarNovoVisitante(visitante, recorrente)];

    // Pediu visita no formulário: o pedido já vai para os casais.
    if (visitante.desejaReceberVisita) envios.push(pedirVisitaPelaFicha(visitante));

    envios.push(notificarVisitante(visitante.nome, visitante.celular));
    envios.push(boasVindasPorEmail(visitante.nome, visitante.email, "visitante"));

    // Cada responsável recebe a própria mensagem, em envios independentes.
    for (const numeroResponsavel of lerNumerosResponsaveis(
      process.env.NOTIFICACAO_WHATSAPP_NUMERO
    )) {
      envios.push(notificarResponsavel(visitante, recorrente, numeroResponsavel));
    }

    const resultados = await Promise.allSettled(envios);
    for (const resultado of resultados) {
      if (resultado.status === "rejected") {
        console.error("Erro ao enviar notificação:", resultado.reason);
      }
    }
  });

  return { ok: true, nome: visitante.nome, recorrente };
}

// ---------------------------------------------------------------------------
// Pedido de visita feito pela ficha
// ---------------------------------------------------------------------------

async function pedirVisitaPelaFicha(visitante: VisitanteValidado): Promise<void> {
  const pessoa = await acharPessoa({
    nome: visitante.nome,
    celular: visitante.celular,
    data_nascimento: visitante.dataNascimento,
  });
  if (!pessoa || (await pedidoEmAndamento(pessoa.id))) return;
  const id = await criarPedido({
    pessoaId: pessoa.id,
    endereco: enderecoDaPessoa(pessoa),
    observacao: null,
    criadoPor: null,
    origem: "ficha",
  });
  const visita = await obterVisita(id);
  if (visita) await convidarCasais(visita);
}
