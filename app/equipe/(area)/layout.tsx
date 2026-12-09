import Link from "next/link";
import { sair } from "@/app/actions/equipe/acesso";
import { BarraTopo } from "@/components/BarraTopo";
import { Menu } from "@/components/equipe/Menu";
import { classeBotao } from "@/components/ui/estilos";
import { exigirUsuario } from "@/lib/equipe/sessao";
import { primeiroNome } from "@/lib/equipe/tipos";
import { paginasDaEquipe } from "@/lib/navegacao";

export default async function LayoutArea({ children }: LayoutProps<"/equipe">) {
  const usuario = await exigirUsuario();

  return (
    <>
      <header className="nao-imprimir flex flex-col gap-4">
        <BarraTopo itens={paginasDaEquipe(usuario.papel)} inicio="/equipe" comSair />
        <p className="font-display text-xl font-semibold text-navy">
          Olá, {primeiroNome(usuario.nome)}
        </p>
        <Menu papel={usuario.papel} />
      </header>

      {children}

      <footer className="nao-imprimir mt-auto flex flex-col gap-3 border-t-2 border-navy/10 pt-6">
        <Link href="/equipe/minha-senha" className={classeBotao("secundario")}>
          Trocar minha senha
        </Link>
        <form action={sair} className="flex flex-col">
          <button type="submit" className={classeBotao("secundario")}>
            Sair
          </button>
        </form>
      </footer>
    </>
  );
}
