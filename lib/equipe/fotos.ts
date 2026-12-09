import "server-only";
import { banco, dados } from "@/lib/equipe/banco";

// ---------------------------------------------------------------------------
// Regras da foto
// ---------------------------------------------------------------------------

/** O celular já reduz a foto para ~50 KB; isto barra arquivos fora do esperado. */
export const TAMANHO_MAXIMO = 300 * 1024;

/** Só JPEG: é o que o celular gera depois de reduzir. Confere pelos primeiros bytes. */
function ehJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

/** Lê a foto do formulário. `null` = nenhuma foto enviada; string = erro para mostrar. */
export async function lerFoto(formulario: FormData): Promise<Uint8Array | null | string> {
  const arquivo = formulario.get("foto");
  if (!(arquivo instanceof File) || arquivo.size === 0) return null;
  if (arquivo.size > TAMANHO_MAXIMO) return "A foto ficou grande demais. Tente outra.";
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  return ehJpeg(bytes) ? bytes : "Não deu para ler esta foto. Tente outra.";
}

// ---------------------------------------------------------------------------
// Guardar, apagar e ler — de uma ficha (pessoa) ou de alguém da equipe
// ---------------------------------------------------------------------------

export type DonoDaFoto = "pessoa" | "equipe";

const ONDE: Record<DonoDaFoto, { tabela: string; chave: string; dono: string }> = {
  pessoa: { tabela: "fotos", chave: "pessoa_id", dono: "pessoas" },
  equipe: { tabela: "fotos_equipe", chave: "equipe_id", dono: "equipe" },
};

export async function guardarFoto(dono: DonoDaFoto, id: string, bytes: Uint8Array): Promise<void> {
  const { tabela, chave, dono: tabelaDono } = ONDE[dono];
  const agora = new Date().toISOString();
  dados(
    await banco()
      .from(tabela)
      .upsert({ [chave]: id, imagem: Buffer.from(bytes).toString("base64"), atualizada_em: agora }, { onConflict: chave })
  );
  dados(await banco().from(tabelaDono).update({ foto_em: agora }).eq("id", id));
}

export async function apagarFoto(dono: DonoDaFoto, id: string): Promise<void> {
  const { tabela, chave, dono: tabelaDono } = ONDE[dono];
  dados(await banco().from(tabela).delete().eq(chave, id));
  dados(await banco().from(tabelaDono).update({ foto_em: null }).eq("id", id));
}

export async function lerImagem(dono: DonoDaFoto, id: string): Promise<Buffer | null> {
  const { tabela, chave } = ONDE[dono];
  const linha = dados(
    await banco().from(tabela).select("imagem").eq(chave, id).maybeSingle()
  ) as { imagem: string } | null;
  return linha ? Buffer.from(linha.imagem, "base64") : null;
}

/** Endereço da foto para a tela; muda quando a foto muda, para não mostrar a antiga. */
export function enderecoDaFoto(
  alvo: { id: string; foto_em?: string | null },
  dono: DonoDaFoto = "pessoa"
): string | null {
  if (!alvo.foto_em) return null;
  const caminho = dono === "pessoa" ? "foto" : "foto-equipe";
  return `/equipe/${caminho}/${alvo.id}?v=${Date.parse(alvo.foto_em)}`;
}
