"use server";

import { revalidatePath } from "next/cache";
import type { Estado } from "@/app/actions/equipe/estado";
import { banco, dados, registrar } from "@/lib/equipe/banco";
import { acharPessoa, obterPessoa } from "@/lib/equipe/pessoas";
import { exigirUsuario } from "@/lib/equipe/sessao";
import { CAMPOS_MEMBRO, errosPorCampo, lerFormulario, membroSchema } from "@/lib/equipe/validacao";

/** A própria pessoa da equipe completa a sua ficha de membro pelo "Meu perfil". */
export async function salvarMeuPerfil(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirUsuario();
  const preenchido = lerFormulario(formulario, CAMPOS_MEMBRO);
  const lido = membroSchema.safeParse(preenchido);
  const campos = lido.success ? {} : errosPorCampo(lido.error);
  // Como no cadastro de membro: o aniversário e o contato dependem destes dois.
  if (!preenchido.celular.trim()) campos.celular = "Informe o seu celular.";
  if (!preenchido.data_nascimento) campos.data_nascimento = "Informe sua data de nascimento.";
  if (!lido.success || Object.keys(campos).length > 0) {
    return { erro: "Alguns campos precisam de atenção.", campos };
  }

  // Pedir visita fica na ficha do visitante e no cadastro público, não no perfil.
  const { quer_visita, ...ficha } = lido.data;
  void quer_visita;
  let atual = usuario.pessoa_id ? await obterPessoa(usuario.pessoa_id) : null;
  const repetida = await acharPessoa(ficha);
  if (!atual && repetida) {
    // Já tinha ficha (como visitante ou membro): usa a mesma, se não for de outra pessoa da equipe.
    const dono = dados(
      await banco().from("equipe").select("id").eq("pessoa_id", repetida.id).maybeSingle()
    ) as { id: string } | null;
    if (dono && dono.id !== usuario.id) return { erro: "Estes dados já estão na ficha de outra pessoa da equipe." };
    atual = repetida;
  } else if (atual && repetida && repetida.id !== atual.id) {
    return { erro: `Já existe outra ficha de ${repetida.nome} com este celular e nascimento. Fale com um responsável.` };
  }

  const agora = new Date().toISOString();
  const registro = { ...ficha, nome: ficha.nome.trim(), tipo: "membro" as const, updated_at: agora };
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
  return { ok: "Seus dados foram salvos." };
}
