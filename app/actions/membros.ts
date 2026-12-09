"use server";

import { headers } from "next/headers";
import type { Estado } from "@/app/actions/equipe/estado";
import { salvarMembro } from "@/lib/equipe/pessoas";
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
  if (!lido.success || Object.keys(campos).length > 0) {
    return { erro: "Alguns campos precisam de atenção.", campos };
  }

  try {
    await salvarMembro({
      ...lido.data,
      receber_mensagens: formulario.get("receber_mensagens") === "sim",
    });
  } catch (erro) {
    console.error("Falha ao cadastrar membro:", erro);
    return { erro: ERRO };
  }
  return { ok: "Cadastro recebido. Obrigado!" };
}
