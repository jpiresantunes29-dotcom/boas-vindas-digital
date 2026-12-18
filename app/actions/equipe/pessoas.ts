"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Estado } from "@/app/actions/equipe/estado";
import { banco, dados, registrar } from "@/lib/equipe/banco";
import { ligarEquipeAFicha } from "@/lib/equipe/ligacaoBanco";
import { acharPessoa, obterPessoa } from "@/lib/equipe/pessoas";
import { exigirResponsavel } from "@/lib/equipe/sessao";
import { CAMPOS_PESSOA, errosPorCampo, lerFormulario, pessoaSchema } from "@/lib/equipe/validacao";

export async function salvarPessoa(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const lido = pessoaSchema.safeParse(lerFormulario(formulario, CAMPOS_PESSOA));
  if (!lido.success) {
    return { erro: "Alguns campos precisam de atenção.", campos: errosPorCampo(lido.error) };
  }

  const pessoaId = String(formulario.get("pessoaId") ?? "");
  const atual = pessoaId ? await obterPessoa(pessoaId) : null;
  if (pessoaId && !atual) return { erro: "Ficha não encontrada." };

  const repetida = await acharPessoa(lido.data);
  if (repetida && repetida.id !== atual?.id) {
    return { erro: `Já existe uma ficha de ${repetida.nome} com este celular e nascimento.` };
  }

  // Todos recebem, a não ser quem pediu para parar falando com alguém da equipe.
  const querMensagens = formulario.get("nao_quer_mensagens") !== "sim";
  const pediuVisita = formulario.get("pediu_visita") === "sim";
  const registro = {
    ...lido.data,
    tipo: formulario.get("tipo") === "membro" ? "membro" : "visitante",
    observacoes: String(formulario.get("observacoes") ?? "").trim().slice(0, 2000) || null,
    receber_mensagens: querMensagens,
    // Marcar de novo desfaz o pedido de parar; desmarcar quem recebia o registra.
    parou_mensagens_em: querMensagens
      ? null
      : atual?.receber_mensagens
        ? (atual.parou_mensagens_em ?? new Date().toISOString())
        : (atual?.parou_mensagens_em ?? null),
    pediu_visita_em: pediuVisita ? (atual?.pediu_visita_em ?? new Date().toISOString()) : null,
    updated_at: new Date().toISOString(),
  };

  let id = atual?.id;
  if (id) {
    dados(await banco().from("pessoas").update(registro).eq("id", id));
  } else {
    const criada = dados(
      await banco().from("pessoas").insert(registro).select("id").single()
    ) as { id: string };
    id = criada.id;
  }
  await registrar(usuario.id, atual ? "ficha alterada" : "ficha criada", id);
  if (!atual) await ligarEquipeAFicha(id);

  revalidatePath("/equipe", "layout");
  redirect(`/equipe/pessoas/${id}?aviso=salva`);
}
