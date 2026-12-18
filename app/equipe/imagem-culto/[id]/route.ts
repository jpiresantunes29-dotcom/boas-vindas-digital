import { idValido } from "@/lib/equipe/banco";
import { lerImagemCulto } from "@/lib/equipe/cultos";
import { obterUsuario } from "@/lib/equipe/sessao";

/** Imagem de convite de culto, para a prévia na tela: só quem está na equipe vê. */
export async function GET(_pedido: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await obterUsuario())) return new Response("Não autorizado", { status: 401 });
  const { id } = await params;
  const base64 = idValido(id) ? await lerImagemCulto(id) : null;
  if (!base64) return new Response("Sem imagem", { status: 404 });

  return new Response(new Uint8Array(Buffer.from(base64, "base64")), {
    headers: {
      "Content-Type": "image/jpeg",
      // Cada imagem nova ganha outro id: pode guardar por um tempo.
      "Cache-Control": "private, max-age=604800, immutable",
    },
  });
}
