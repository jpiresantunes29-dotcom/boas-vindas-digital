import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { banco, dados, idValido } from "@/lib/equipe/banco";
import { obterUrlSite } from "@/lib/seo/siteUrl";

// ---------------------------------------------------------------------------
// Links pessoais: o visitador abre a visita sem senha
// ---------------------------------------------------------------------------

let segredoEmCache: string | null = null;

async function segredo(): Promise<string> {
  if (segredoEmCache) return segredoEmCache;
  const linha = dados(
    await banco().from("configuracoes").select("valor").eq("chave", "segredo_links").maybeSingle()
  ) as { valor: string } | null;
  if (!linha?.valor) throw new Error("Falta o segredo dos links (migração 0012).");
  segredoEmCache = linha.valor;
  return segredoEmCache;
}

export async function assinar(visitaId: string, equipeId: string): Promise<string> {
  return createHmac("sha256", await segredo())
    .update(`${visitaId}:${equipeId}`)
    .digest("base64url")
    .slice(0, 24);
}

export async function assinaturaValida(visitaId: string, equipeId: string, assinatura: string) {
  if (!idValido(visitaId) || !idValido(equipeId) || typeof assinatura !== "string") return false;
  const esperada = Buffer.from(await assinar(visitaId, equipeId));
  const recebida = Buffer.from(assinatura);
  return esperada.length === recebida.length && timingSafeEqual(esperada, recebida);
}

export async function linkPessoal(visitaId: string, equipeId: string): Promise<string> {
  return `${obterUrlSite()}/visita/${visitaId}/${equipeId}/${await assinar(visitaId, equipeId)}`;
}
