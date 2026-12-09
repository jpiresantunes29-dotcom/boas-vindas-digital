import { BarraTopo } from "@/components/BarraTopo";
import { Creditos } from "@/components/Creditos";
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
      </header>

      {children}

      <footer className="nao-imprimir mt-auto border-t-2 border-navy/10 pt-2">
        <Creditos />
      </footer>
    </>
  );
}
