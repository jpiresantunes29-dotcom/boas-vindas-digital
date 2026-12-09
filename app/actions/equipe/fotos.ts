"use server";

import { revalidatePath } from "next/cache";
import type { Estado } from "@/app/actions/equipe/estado";
import { registrar } from "@/lib/equipe/banco";
import { apagarFoto, guardarFoto, lerFoto, type DonoDaFoto } from "@/lib/equipe/fotos";
import { obterPessoa } from "@/lib/equipe/pessoas";
import { exigirResponsavel, exigirUsuario } from "@/lib/equipe/sessao";

async function aplicar(dono: DonoDaFoto, id: string, autor: string, formulario: FormData): Promise<Estado> {
  const foto = await lerFoto(formulario);
  if (typeof foto === "string") return { erro: foto };
  if (foto) await guardarFoto(dono, id, foto);
  else await apagarFoto(dono, id);
  await registrar(autor, foto ? "foto trocada" : "foto removida", id);
  revalidatePath("/equipe", "layout");
  return { ok: foto ? "Foto salva." : "Foto removida." };
}

/** Foto de uma ficha: só o responsável. */
export async function trocarFoto(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const pessoa = await obterPessoa(String(formulario.get("pessoaId") ?? ""));
  if (!pessoa) return { erro: "Ficha não encontrada." };
  return aplicar("pessoa", pessoa.id, usuario.id, formulario);
}

/** A própria foto, de quem é da equipe. */
export async function trocarMinhaFoto(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirUsuario();
  return aplicar("equipe", usuario.id, usuario.id, formulario);
}
