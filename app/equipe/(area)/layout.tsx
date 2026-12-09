import Link from "next/link";
import { BarraTopo } from "@/components/BarraTopo";
import { Iniciais } from "@/components/equipe/fichas";
import { enderecoDaFoto } from "@/lib/equipe/fotos";
import { exigirUsuario } from "@/lib/equipe/sessao";
import { primeiroNome } from "@/lib/equipe/tipos";
import { paginasDaEquipe } from "@/lib/navegacao";

export default async function LayoutArea({ children }: LayoutProps<"/equipe">) {
  const usuario = await exigirUsuario();

  return (
    <>
      <header className="nao-imprimir flex flex-col gap-4">
        <BarraTopo itens={paginasDaEquipe(usuario.papel)} inicio="/equipe" comSair />
        <Link
          href="/equipe/minha-senha"
          className="flex items-center gap-3 self-start rounded-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-gold/60"
        >
          <Iniciais pessoa={{ nome: usuario.nome, tipo: "membro" }} foto={enderecoDaFoto(usuario, "equipe")} pequena />
          <span className="font-display text-xl font-semibold text-navy">Olá, {primeiroNome(usuario.nome)}</span>
        </Link>
      </header>

      {children}
    </>
  );
}
