"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import type { Estado } from "@/app/actions/equipe/estado";
import { guardarFoto, lerFoto } from "@/lib/equipe/fotos";
import { obterPessoa, salvarMembro } from "@/lib/equipe/pessoas";
import { lerNumerosResponsaveis } from "@/lib/notificacao/enviarWhatsApp";
import { notificarMembro, notificarResponsavelMembro } from "@/lib/notificacao/filaWhatsApp";
import { CAMPOS_PESSOA, errosPorCampo, lerFormulario, pessoaSchema } from "@/lib/equipe/validacao";
import { pareceBot } from "@/lib/seguranca/honeypot";
import { excedeuLimite } from "@/lib/seguranca/rateLimit";

const ERRO = "Não conseguimos enviar agora. Seus dados continuam aqui — toque em enviar de novo.";

export async function cadastrarMembro(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const cabecalhos = await headers();
  const ip = cabecalhos.get("x-real-ip") ?? cabecalhos.get("x-forwarded-for") ?? "desconhecido";
  if (excedeuLimite(`membros:${ip}`)) {
    return { erro: "Muitas tentativas em pouco tempo. Espere um minuto e tente de novo." };
  }
  if (pareceBot(String(formulario.get("verificacao-extra") ?? ""))) return { erro: ERRO };

  const preenchido = lerFormulario(formulario, CAMPOS_PESSOA);
  const lido = pessoaSchema.safeParse(preenchido);
  const campos = lido.success ? {} : errosPorCampo(lido.error);
  // Neste cadastro os dois são obrigatórios, diferente da ficha feita pela equipe.
  if (!preenchido.celular.trim()) campos.celular = "Informe o seu celular.";
  if (!preenchido.data_nascimento) campos.data_nascimento = "Informe sua data de nascimento.";
  if (formulario.get("aceitaPrivacidade") !== "sim") {
    campos.aceitaPrivacidade = "Para enviar, confirme que leu e concorda com o aviso de privacidade.";
  }
  const foto = await lerFoto(formulario);
  if (typeof foto === "string") campos.foto = foto;
  if (!lido.success || Object.keys(campos).length > 0) {
    return { erro: "Alguns campos precisam de atenção.", campos };
  }

  let salvo: Awaited<ReturnType<typeof salvarMembro>>;
  try {
    salvo = await salvarMembro({
      ...lido.data,
      // Não é pergunta do formulário: quem não quiser receber avisa a equipe.
      receber_mensagens: true,
    });
    // Formulário público: só põe foto em quem ainda não tem, nunca troca a de alguém.
    if (foto instanceof Uint8Array && !(await obterPessoa(salvo.id))?.foto_em) {
      await guardarFoto("pessoa", salvo.id, foto);
    }
  } catch (erro) {
    console.error("Falha ao cadastrar membro:", erro);
    return { erro: ERRO };
  }

  // Depois da resposta: falha no WhatsApp não desfaz o cadastro.
  const membro = lido.data;
  const { antes, parouMensagens } = salvo;
  after(async () => {
    const envios: Promise<void>[] = [];
    // Quem pediu para não receber mensagens não recebe a confirmação.
    if (!parouMensagens) envios.push(notificarMembro(membro.nome, membro.celular));
    for (const numero of lerNumerosResponsaveis(process.env.NOTIFICACAO_WHATSAPP_NUMERO)) {
      envios.push(notificarResponsavelMembro(membro, antes, numero));
    }
    for (const resultado of await Promise.allSettled(envios)) {
      if (resultado.status === "rejected") console.error("Erro ao avisar do novo membro:", resultado.reason);
    }
  });
  return { ok: "Cadastro recebido. Obrigado!" };
}
