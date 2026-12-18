import Link from "next/link";
import { BarraTopo } from "@/components/BarraTopo";
import { Iniciais } from "@/components/equipe/fichas";
import { enderecoDaFoto } from "@/lib/equipe/fotos";
import { exigirUsuario } from "@/lib/equipe/sessao";
import { primeiroNome } from "@/lib/equipe/tipos";
import { PAGINAS_DA_CONTA, paginasDaEquipe } from "@/lib/navegacao";

export default async function LayoutArea({ children }: LayoutProps<"/equipe">) {
  const usuario = await exigirUsuario();

  return (
    <>
      <header className="nao-imprimir flex flex-col gap-4">
        <BarraTopo
          itens={paginasDaEquipe(usuario.papel)}
          inicio="/equipe"
          conta={{
            nome: primeiroNome(usuario.nome),
            avatar: <Iniciais pessoa={{ nome: usuario.nome, tipo: "membro" }} foto={enderecoDaFoto(usuario, "equipe")} pequena />,
            itens: PAGINAS_DA_CONTA,
          }}
        />
        <Link
          href="/equipe/minha-senha"
          className="flex items-center gap-3 self-start rounded-md focus:outline-none focus-visible:ring-4 focus-visible:ring-accent"
        >
          <Iniciais pessoa={{ nome: usuario.nome, tipo: "membro" }} foto={enderecoDaFoto(usuario, "equipe")} pequena />
          <span className="text-xl font-semibold text-ink">Olá, {primeiroNome(usuario.nome)}</span>
        </Link>
      </header>

      {children}
    </>
  );
}
