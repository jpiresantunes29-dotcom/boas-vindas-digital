import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { banco, dados } from "@/lib/equipe/banco";
import { gerarToken, resumirToken } from "@/lib/equipe/senha";
import type { MembroEquipe } from "@/lib/equipe/tipos";

export const COOKIE_SESSAO = "equipe_sessao";
export const DIAS_DE_SESSAO = 90;

export async function criarSessao(equipeId: string): Promise<void> {
  const token = gerarToken();
  const validade = DIAS_DE_SESSAO * 24 * 60 * 60;
  dados(
    await banco()
      .from("sessoes")
      .insert({
        token_hash: resumirToken(token),
        equipe_id: equipeId,
        expira_em: new Date(Date.now() + validade * 1000).toISOString(),
      })
  );

  (await cookies()).set(COOKIE_SESSAO, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: validade,
  });
}

export async function encerrarSessao(): Promise<void> {
  const pote = await cookies();
  const token = pote.get(COOKIE_SESSAO)?.value;
  if (token) {
    dados(await banco().from("sessoes").delete().eq("token_hash", resumirToken(token)));
  }
  pote.delete(COOKIE_SESSAO);
}

export const obterUsuario = cache(async (): Promise<MembroEquipe | null> => {
  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  if (!token) return null;

  const sessao = dados(
    await banco()
      .from("sessoes")
      .select("equipe_id, expira_em")
      .eq("token_hash", resumirToken(token))
      .maybeSingle()
  ) as { equipe_id: string; expira_em: string } | null;
  if (!sessao || new Date(sessao.expira_em).getTime() < Date.now()) return null;

  const usuario = dados(
    await banco()
      .from("equipe")
      .select("id, nome, celular, papel, ativo, criador, cargo, foto_em, pessoa_id, precisa_ficha")
      .eq("id", sessao.equipe_id)
      .maybeSingle()
  ) as MembroEquipe | null;
  return usuario?.ativo ? usuario : null;
});

// Toda página e toda ação da área da equipe começa por uma destas duas.

export async function exigirUsuario(): Promise<MembroEquipe> {
  const usuario = await obterUsuario();
  if (!usuario) redirect("/equipe/entrar");
  return usuario;
}

export async function exigirResponsavel(): Promise<MembroEquipe> {
  const usuario = await exigirUsuario();
  if (usuario.papel !== "responsavel") redirect("/equipe");
  return usuario;
}
