import Link from "next/link";
import { Secao, Titulo, Vazio } from "@/components/equipe/layout";
import { Campo } from "@/components/ui/Campo";
import { classeBotao, classeInput } from "@/components/ui/estilos";
import { filtrarPessoas, listarPessoas } from "@/lib/equipe/pessoas";
import { exigirUsuario } from "@/lib/equipe/sessao";
import { obterUrlSite } from "@/lib/seo/siteUrl";

const LIMITE = 50;

export default async function PaginaPessoas({ searchParams }: PageProps<"/equipe/pessoas">) {
  const usuario = await exigirUsuario();
  const { q } = await searchParams;
  const busca = typeof q === "string" ? q : "";
  const encontradas = filtrarPessoas(await listarPessoas(), busca);
  const convite = `Olá! Faça o seu cadastro de membro na Aliança Cristã Curitiba: ${obterUrlSite()}/membros`;

  return (
    <>
      <Titulo>Pessoas</Titulo>
      <p className="text-base text-ink-muted">Fichas de visitantes e membros da igreja.</p>

      <form className="flex flex-col gap-3">
        <Campo id="q" rotulo="Procurar pelo nome ou celular">
          <input id="q" name="q" type="search" defaultValue={busca} className={classeInput} />
        </Campo>
        <button type="submit" className={classeBotao("secundario")}>
          Procurar
        </button>
      </form>

      <Secao titulo={busca ? `Resultado (${encontradas.length})` : `Todas as fichas (${encontradas.length})`}>
        {encontradas.length === 0 && <Vazio>Ninguém encontrado.</Vazio>}
        <ul className="flex flex-col gap-3">
          {encontradas.slice(0, LIMITE).map((p) => (
            <li key={p.id}>
              <Link
                href={`/equipe/pessoas/${p.id}`}
                className="flex min-h-[56px] items-center justify-between gap-3 rounded-xl border-2 border-navy/20 bg-white px-4 py-2 underline underline-offset-4"
              >
                <span>{p.nome}</span>
                <span className="text-base text-ink-muted">
                  {p.tipo === "membro" ? "Membro" : "Visitante"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {encontradas.length > LIMITE && (
          <p>
            Mostrando {LIMITE} de {encontradas.length}. Use a busca para achar os outros.
          </p>
        )}
      </Secao>

      {usuario.papel === "responsavel" && (
        <Secao titulo="Adicionar pessoas">
          <Link href="/equipe/pessoas/nova" className={classeBotao()}>
            Nova ficha
          </Link>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(convite)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={classeBotao("secundario")}
          >
            Enviar o link de cadastro aos membros
          </a>
        </Secao>
      )}
    </>
  );
}
