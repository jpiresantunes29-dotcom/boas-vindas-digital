import { idValido } from "@/lib/equipe/banco";
import { lerImagem } from "@/lib/equipe/fotos";
import { obterUsuario } from "@/lib/equipe/sessao";

/** Foto de alguém da equipe: só quem está na equipe vê. */
export async function GET(_pedido: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await obterUsuario())) return new Response("Não autorizado", { status: 401 });
  const { id } = await params;
  const imagem = idValido(id) ? await lerImagem("equipe", id) : null;
  if (!imagem) return new Response("Sem foto", { status: 404 });

  return new Response(new Uint8Array(imagem), {
    headers: {
      "Content-Type": "image/jpeg",
      // O endereço muda quando a foto muda (?v=), então pode guardar por um tempo.
      "Cache-Control": "private, max-age=604800, immutable",
    },
  });
}
