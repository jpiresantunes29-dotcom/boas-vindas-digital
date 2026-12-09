"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Estado } from "@/app/actions/equipe/estado";
import { banco, dados, registrar } from "@/lib/equipe/banco";
import { conferirSenha, mesmoSegredo, protegerSenha, senhaFraca } from "@/lib/equipe/senha";
import { criarSessao, encerrarSessao, exigirUsuario } from "@/lib/equipe/sessao";
import { celularDeAcesso, lerFormulario, senhaSchema } from "@/lib/equipe/validacao";
import { excedeuLimite } from "@/lib/seguranca/rateLimit";

const MAX_FALHAS = 5;
const MINUTOS_BLOQUEIO = 15;
const ERRO_ACESSO = "Celular ou senha não conferem. Confira os números e tente de novo.";
const MUITAS_TENTATIVAS = "Muitas tentativas. Espere um pouco e tente de novo.";

async function ipDoPedido() {
  const cabecalhos = await headers();
  return (
    cabecalhos.get("x-real-ip") ??
    cabecalhos.get("x-forwarded-for")?.split(",")[0] ??
    "desconhecido"
  ).trim();
}

// ---------------------------------------------------------------------------
// Entrar e sair
// ---------------------------------------------------------------------------

export async function entrar(_anterior: Estado, formulario: FormData): Promise<Estado> {
  if (excedeuLimite(`entrar:${await ipDoPedido()}`)) return { erro: MUITAS_TENTATIVAS };

  const { celular, senha } = lerFormulario(formulario, ["celular", "senha"]);
  const membro = dados(
    await banco()
      .from("equipe")
      .select("id, senha_hash, ativo, falhas_login, bloqueado_ate")
      .eq("celular", celularDeAcesso.parse(celular))
      .maybeSingle()
  ) as {
    id: string;
    senha_hash: string;
    ativo: boolean;
    falhas_login: number;
    bloqueado_ate: string | null;
  } | null;

  if (!membro || !membro.ativo) return { erro: ERRO_ACESSO };
  if (membro.bloqueado_ate && Date.parse(membro.bloqueado_ate) > Date.now()) {
    return {
      erro: `Senha errada muitas vezes. Espere ${MINUTOS_BLOQUEIO} minutos ou peça uma senha nova ao responsável.`,
    };
  }

  // A tentativa é contada antes de conferir a senha, e só se ninguém contou
  // outra ao mesmo tempo: pedidos simultâneos não furam o limite.
  const falhas = membro.falhas_login + 1;
  const bloquear = falhas >= MAX_FALHAS;
  const contada = dados(
    await banco()
      .from("equipe")
      .update({
        falhas_login: bloquear ? 0 : falhas,
        bloqueado_ate: bloquear
          ? new Date(Date.now() + MINUTOS_BLOQUEIO * 60_000).toISOString()
          : null,
      })
      .eq("id", membro.id)
      .eq("falhas_login", membro.falhas_login)
      .select("id")
  ) as unknown[];
  if (contada.length === 0) return { erro: MUITAS_TENTATIVAS };
  if (!(await conferirSenha(senha.trim(), membro.senha_hash))) return { erro: ERRO_ACESSO };

  dados(
    await banco()
      .from("equipe")
      .update({ falhas_login: 0, bloqueado_ate: null })
      .eq("id", membro.id)
  );
  await criarSessao(membro.id);
  redirect("/equipe");
}

export async function sair(): Promise<void> {
  await encerrarSessao();
  redirect("/equipe/entrar");
}

// ---------------------------------------------------------------------------
// Primeiro acesso (só enquanto não existe ninguém na equipe)
// ---------------------------------------------------------------------------

export async function criarPrimeiroAcesso(_anterior: Estado, formulario: FormData): Promise<Estado> {
  if (excedeuLimite(`primeiro:${await ipDoPedido()}`)) return { erro: MUITAS_TENTATIVAS };

  const campos = lerFormulario(formulario, ["chave", "nome", "celular", "senha"]);
  const chave = process.env.CHAVE_PRIMEIRO_ACESSO;
  if (!chave || !mesmoSegredo(campos.chave.trim(), chave)) {
    return { erro: "A chave de instalação não confere." };
  }
  const existentes = dados(await banco().from("equipe").select("id").limit(1)) as unknown[];
  if (existentes.length > 0) return { erro: "O primeiro acesso já foi criado. Use a tela de entrada." };

  const celular = celularDeAcesso.parse(campos.celular);
  if (campos.nome.trim().length < 2) return { erro: "Informe o seu nome." };
  if (celular.length < 10) return { erro: "Informe o celular com DDD." };
  if (!senhaSchema.safeParse(campos.senha).success || senhaFraca(campos.senha)) {
    return { erro: "Escolha 6 números que não sejam repetidos nem em sequência." };
  }

  const criado = dados(
    await banco()
      .from("equipe")
      .insert({
        nome: campos.nome.trim(),
        celular,
        papel: "responsavel",
        senha_hash: await protegerSenha(campos.senha),
      })
      .select("id")
      .single()
  ) as { id: string };
  await registrar(criado.id, "primeiro acesso criado", criado.id);
  await criarSessao(criado.id);
  redirect("/equipe");
}

// ---------------------------------------------------------------------------
// Trocar a própria senha
// ---------------------------------------------------------------------------

export async function trocarSenha(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirUsuario();
  if (excedeuLimite(`senha:${usuario.id}`)) return { erro: MUITAS_TENTATIVAS };
  const { atual, nova } = lerFormulario(formulario, ["atual", "nova"]);

  const guardada = dados(
    await banco().from("equipe").select("senha_hash").eq("id", usuario.id).single()
  ) as { senha_hash: string };
  if (!(await conferirSenha(atual, guardada.senha_hash))) return { erro: "A senha atual não confere." };
  if (!senhaSchema.safeParse(nova).success || senhaFraca(nova)) {
    return { erro: "Escolha 6 números que não sejam repetidos nem em sequência." };
  }

  dados(
    await banco()
      .from("equipe")
      .update({ senha_hash: await protegerSenha(nova) })
      .eq("id", usuario.id)
  );
  return { ok: "Senha trocada. Use a nova na próxima entrada." };
}
