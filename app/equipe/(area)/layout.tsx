import { cookies } from "next/headers";
import Link from "next/link";
import { BarraTopo } from "@/components/BarraTopo";
import { AvisoCadastroPendente, QuadroCompletarCadastro } from "@/components/equipe/CadastroPendente";
import { Iniciais } from "@/components/equipe/fichas";
import { BolinhaPendente } from "@/components/ui/BolinhaPendente";
import { enderecoDaFoto } from "@/lib/equipe/fotos";
import { camposFaltando, chavesFaltando, cookieBoasVindas } from "@/lib/equipe/ligacao";
import { obterPessoa } from "@/lib/equipe/pessoas";
import { exigirUsuario } from "@/lib/equipe/sessao";
import { primeiroNome } from "@/lib/equipe/tipos";
import { PAGINAS_DA_CONTA, paginasDaEquipe } from "@/lib/navegacao";

export default async function LayoutArea({ children }: LayoutProps<"/equipe">) {
  const usuario = await exigirUsuario();
  const ficha = usuario.pessoa_id ? await obterPessoa(usuario.pessoa_id) : null;
  // Sem ficha ainda: começa com o nome e o celular do acesso.
  const dadosIniciais = ficha ?? { nome: usuario.nome, celular: usuario.celular };
  const faltando = chavesFaltando(ficha);
  const rotulos = camposFaltando(ficha);
  const pendente = faltando.length > 0;
  // Adicionado por um responsável só com nome e celular, e ainda não dispensou a boas-vindas.
  const primeiraVez = !ficha && !(await cookies()).has(cookieBoasVindas(usuario.id));

  const avatar = (
    <span className="relative inline-flex">
      <Iniciais pessoa={{ nome: usuario.nome, tipo: "membro" }} foto={enderecoDaFoto(usuario, "equipe")} pequena />
      {pendente && (
        <span className="absolute -top-1 -right-1">
          <BolinhaPendente rotulo="Cadastro pendente" />
        </span>
      )}
    </span>
  );

  return (
    <>
      <header className="nao-imprimir flex flex-col gap-4">
        <BarraTopo
          itens={paginasDaEquipe(usuario.papel)}
          inicio="/equipe"
          conta={{
            nome: primeiroNome(usuario.nome),
            avatar,
            itens: PAGINAS_DA_CONTA.map((i) => (i.href === "/equipe/minha-senha" ? { ...i, pendente } : i)),
          }}
        />
        <Link
          href="/equipe/minha-senha"
          className="flex items-center gap-3 self-start rounded-md focus:outline-none focus-visible:ring-4 focus-visible:ring-accent"
        >
          {avatar}
          <span className="text-xl font-semibold text-ink">Olá, {primeiroNome(usuario.nome)}</span>
        </Link>
        {pendente && <AvisoCadastroPendente rotulos={rotulos} />}
      </header>

      <QuadroCompletarCadastro
        ficha={dadosIniciais}
        faltando={faltando}
        rotulos={rotulos}
        primeiraVez={primeiraVez}
        equipeId={usuario.id}
      />

      {children}
    </>
  );
}
