"use server";

import { revalidatePath } from "next/cache";
import type { Estado } from "@/app/actions/equipe/estado";
import { registrar } from "@/lib/equipe/banco";
import { apagarFoto, guardarFoto, lerFoto } from "@/lib/equipe/fotos";
import { obterPessoa } from "@/lib/equipe/pessoas";
import { exigirResponsavel } from "@/lib/equipe/sessao";

export async function trocarFoto(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const pessoa = await obterPessoa(String(formulario.get("pessoaId") ?? ""));
  if (!pessoa) return { erro: "Ficha não encontrada." };

  const foto = await lerFoto(formulario);
  if (typeof foto === "string") return { erro: foto };

  if (foto) await guardarFoto(pessoa.id, foto);
  else await apagarFoto(pessoa.id);
  await registrar(usuario.id, foto ? "foto trocada" : "foto removida", pessoa.id);
  revalidatePath("/equipe", "layout");
  return { ok: foto ? "Foto salva." : "Foto removida." };
}
