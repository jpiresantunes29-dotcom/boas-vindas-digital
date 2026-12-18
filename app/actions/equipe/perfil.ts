"use server";

import { revalidatePath } from "next/cache";
import type { Estado } from "@/app/actions/equipe/estado";
import { banco, dados, registrar } from "@/lib/equipe/banco";
import { CAMPOS_DO_PERFIL, chavesFaltando } from "@/lib/equipe/ligacao";
import { acharPessoa, obterPessoa } from "@/lib/equipe/pessoas";
import { exigirUsuario } from "@/lib/equipe/sessao";
import type { MembroEquipe, Pessoa } from "@/lib/equipe/tipos";
import { CAMPOS_PESSOA, errosPorCampo, lerFormulario, perfilSchema } from "@/lib/equipe/validacao";

type Usuario = Pick<MembroEquipe, "id" | "pessoa_id">;

// ---------------------------------------------------------------------------
// Gravar a ficha de quem é da equipe
// ---------------------------------------------------------------------------

/**
 * Grava a ficha da própria pessoa da equipe, sem duplicar quem já tinha ficha
 * (como visitante ou membro). "Como conheceu" é só dos visitantes: o perfil
 * não mexe nesses campos. O pedido de oração só muda quando veio no formulário.
 */
async function gravarFicha(usuario: Usuario, preenchido: Record<string, string>): Promise<Estado | null> {
  const lido = perfilSchema.safeParse(preenchido);
  if (!lido.success) {
    const campos = errosPorCampo(lido.error);
    return { erro: "Alguns campos precisam de atenção.", campos };
  }
  const { pedido_oracao, ...ficha } = lido.data;

  let atual = usuario.pessoa_id ? await obterPessoa(usuario.pessoa_id) : null;
  const repetida = await acharPessoa(ficha);
  if (!atual && repetida) {
    const dono = dados(
      await banco().from("equipe").select("id").eq("pessoa_id", repetida.id).maybeSingle()
    ) as { id: string } | null;
    if (dono && dono.id !== usuario.id) return { erro: "Estes dados já estão na ficha de outra pessoa da equipe." };
    atual = repetida;
  } else if (atual && repetida && repetida.id !== atual.id) {
    return { erro: `Já existe outra ficha de ${repetida.nome} com este celular e nascimento. Fale com um responsável.` };
  }

  const agora = new Date().toISOString();
  const registro = {
    ...ficha,
    ...("pedido_oracao" in preenchido && { pedido_oracao }),
    nome: ficha.nome.trim(),
    tipo: "membro" as const,
    updated_at: agora,
  };
  let id = atual?.id;
  if (id) {
    dados(await banco().from("pessoas").update(registro).eq("id", id));
  } else {
    const criada = dados(
      await banco().from("pessoas").insert({ ...registro, receber_mensagens: true }).select("id").single()
    ) as { id: string };
    id = criada.id;
  }
  if (usuario.pessoa_id !== id) {
    dados(await banco().from("equipe").update({ pessoa_id: id }).eq("id", usuario.id));
  }
  await registrar(usuario.id, atual ? "perfil: ficha alterada" : "perfil: ficha criada", id);
  revalidatePath("/equipe", "layout");
  return null;
}

// ---------------------------------------------------------------------------
// Meu perfil (todos os dados) e o quadro de completar o cadastro (só o que falta)
// ---------------------------------------------------------------------------

/** A própria pessoa da equipe completa a sua ficha de membro pelo "Meu perfil". */
export async function salvarMeuPerfil(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirUsuario();
  const preenchido = lerFormulario(formulario, [...CAMPOS_PESSOA, "pedido_oracao"]);
  const campos: Record<string, string> = {};
  // Como no cadastro de membro: o aniversário e o contato dependem destes dois.
  if (!preenchido.celular.trim()) campos.celular = "Informe o seu celular.";
  if (!preenchido.data_nascimento) campos.data_nascimento = "Informe sua data de nascimento.";
  const problema = await gravarSeDer(usuario, preenchido, campos);
  if (problema) return problema;
  const faltam = chavesFaltando(await fichaAtual(usuario.id));
  return {
    ok: faltam.length ? "Seus dados foram salvos. Ainda falta completar o que está com a bolinha vermelha." : "Seus dados foram salvos.",
  };
}

/** O quadro que abre ao entrar: grava só o que faltava, e todos esses dados são obrigatórios. */
export async function completarCadastro(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirUsuario();
  const ficha = usuario.pessoa_id ? await obterPessoa(usuario.pessoa_id) : null;
  const faltavam = new Set<string>(chavesFaltando(ficha));

  // Começa pelo que já está na ficha e põe por cima o que veio no quadro.
  const preenchido: Record<string, string> = Object.fromEntries(
    CAMPOS_PESSOA.map((c) => [c, String((ficha as Partial<Pessoa> | null)?.[c as keyof Pessoa] ?? "")])
  );
  if (!ficha) {
    preenchido.nome = usuario.nome;
    preenchido.celular = usuario.celular;
  }
  for (const campo of CAMPOS_PESSOA) {
    if (formulario.has(campo)) preenchido[campo] = String(formulario.get(campo) ?? "");
  }

  const campos: Record<string, string> = {};
  for (const [campo, rotulo] of CAMPOS_DO_PERFIL) {
    if (faltavam.has(campo) && !preenchido[campo]?.trim()) campos[campo] = `Preencha: ${rotulo.toLowerCase()}.`;
  }
  const problema = await gravarSeDer(usuario, preenchido, campos);
  if (problema) return problema;
  return { ok: "Pronto! Seu cadastro está completo. Obrigado!" };
}

async function gravarSeDer(usuario: Usuario, preenchido: Record<string, string>, campos: Record<string, string>) {
  if (Object.keys(campos).length > 0) {
    const lido = perfilSchema.safeParse(preenchido);
    return { erro: "Alguns campos precisam de atenção.", campos: { ...(lido.success ? {} : errosPorCampo(lido.error)), ...campos } };
  }
  return gravarFicha(usuario, preenchido);
}

async function fichaAtual(equipeId: string): Promise<Pessoa | null> {
  const linha = dados(await banco().from("equipe").select("pessoa_id").eq("id", equipeId).maybeSingle()) as {
    pessoa_id: string | null;
  } | null;
  return linha?.pessoa_id ? obterPessoa(linha.pessoa_id) : null;
}
