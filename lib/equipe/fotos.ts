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
// Guardar, apagar e ler
// ---------------------------------------------------------------------------

export async function guardarFoto(pessoaId: string, bytes: Uint8Array): Promise<void> {
  const agora = new Date().toISOString();
  dados(
    await banco()
      .from("fotos")
      .upsert(
        { pessoa_id: pessoaId, imagem: Buffer.from(bytes).toString("base64"), atualizada_em: agora },
        { onConflict: "pessoa_id" }
      )
  );
  dados(await banco().from("pessoas").update({ foto_em: agora }).eq("id", pessoaId));
}

export async function apagarFoto(pessoaId: string): Promise<void> {
  dados(await banco().from("fotos").delete().eq("pessoa_id", pessoaId));
  dados(await banco().from("pessoas").update({ foto_em: null }).eq("id", pessoaId));
}

export async function lerImagem(pessoaId: string): Promise<Buffer | null> {
  const linha = dados(
    await banco().from("fotos").select("imagem").eq("pessoa_id", pessoaId).maybeSingle()
  ) as { imagem: string } | null;
  return linha ? Buffer.from(linha.imagem, "base64") : null;
}

/** Endereço da foto para a tela; muda quando a foto muda, para não mostrar a antiga. */
export function enderecoDaFoto(pessoa: { id: string; foto_em: string | null }): string | null {
  return pessoa.foto_em ? `/equipe/foto/${pessoa.id}?v=${Date.parse(pessoa.foto_em)}` : null;
}
