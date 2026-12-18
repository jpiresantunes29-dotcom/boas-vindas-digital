import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Destaque } from "@/components/Destaque";
import { AcoesDoCasal } from "@/components/equipe/AcoesDoCasal";
import { FichaDaVisita } from "@/components/equipe/FichaDaVisita";
import { casalDe, listarCasais } from "@/lib/equipe/casais";
import { hojeNaIgreja } from "@/lib/equipe/datas";
import { assinaturaValida } from "@/lib/equipe/links";
import { primeiroNome } from "@/lib/equipe/tipos";
import { obterVisita } from "@/lib/equipe/visitas";

// Página que o visitador abre pelo link do WhatsApp, sem senha. O link é só dele.

export const metadata: Metadata = {
  title: "Pedido de visita",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function PaginaVisitaDoCasal({
  params,
}: PageProps<"/visita/[visitaId]/[equipeId]/[assinatura]">) {
  const { visitaId, equipeId, assinatura } = await params;
  if (!(await assinaturaValida(visitaId, equipeId, assinatura))) notFound();

  const [visita, casais] = await Promise.all([obterVisita(visitaId), listarCasais()]);
  if (!visita) notFound();
  const hoje = hojeNaIgreja();
  const meuCasal = casalDe(casais, equipeId);
  const eu = meuCasal && [meuCasal.ele, meuCasal.ela].find((m) => m.id === equipeId);
  const ehNossa = Boolean(meuCasal && visita.casal_id === meuCasal.id);
  const outroCasal = Boolean(visita.casal_id && !ehNossa);

  let recado: string | null = null;
  if (visita.situacao === "cancelada") recado = "Esta visita foi cancelada. Vocês não precisam ir.";
  else if (visita.situacao === "realizada") recado = "Esta visita já aconteceu. Obrigado! 🙏";
  else if (outroCasal) recado = "Esta visita já tem visitadores. Obrigado pela disponibilidade! 🙏";

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-6 px-4 pt-0 pb-8 text-[1.125rem] leading-relaxed">
      <Destaque titulo={`Visita a ${visita.pessoa.nome}`}>
        {eu ? `Olá, ${primeiroNome(eu.nome)}!` : "Pedido de visita"}
      </Destaque>

      {recado ? (
        <p role="status" className="rounded-md border-2 border-ink bg-accent-soft px-4 py-4 text-center text-xl">
          {recado}
        </p>
      ) : (
        <>
          <AcoesDoCasal
            identidade={{ visitaId, equipeId, assinatura }}
            situacao={visita.situacao}
            data={visita.data}
            hora={visita.hora}
            hoje={hoje}
            nomePessoa={primeiroNome(visita.pessoa.nome)}
            podeAssumir={Boolean(meuCasal?.ativo)}
            podeCuidar={ehNossa}
          />
          <FichaDaVisita visita={visita} hoje={hoje} mostrarCasal={ehNossa} />
        </>
      )}
    </main>
  );
}
