import { registrar } from "@/lib/equipe/banco";
import { montarCopia } from "@/lib/equipe/copia";
import { hojeNaIgreja } from "@/lib/equipe/datas";
import { exigirResponsavel } from "@/lib/equipe/sessao";

export const maxDuration = 60;

export async function GET() {
  const usuario = await exigirResponsavel();
  const copia = await montarCopia();
  await registrar(usuario.id, "cópia dos dados baixada");

  return new Response(copia, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="copia-igreja-${hojeNaIgreja()}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
