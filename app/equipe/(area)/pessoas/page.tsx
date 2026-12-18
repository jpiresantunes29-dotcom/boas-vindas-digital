import type { Metadata } from "next";
import Link from "next/link";
import { Abas, Secao, Titulo, Vazio } from "@/components/equipe/layout";
import { ABAS_PESSOAS } from "@/lib/equipe/telas";
import { CartaoPessoa } from "@/components/equipe/fichas";
import { enderecoDaFoto } from "@/lib/equipe/fotos";
import { Campo } from "@/components/ui/Campo";
import { classeBotao, classeInput } from "@/components/ui/estilos";
import { filtrarPessoas, listarPessoas } from "@/lib/equipe/pessoas";
import { exigirUsuario } from "@/lib/equipe/sessao";
import { obterUrlSite } from "@/lib/seo/siteUrl";
import { listarCasais } from "@/lib/equipe/casais";
import { rotuloDaEquipe } from "@/lib/equipe/ligacao";
import { listarEquipe } from "@/lib/equipe/visitas";

export const metadata: Metadata = { title: "Pessoas" };

const LIMITE = 50;

export default async function PaginaPessoas({ searchParams }: PageProps<"/equipe/pessoas">) {
  const usuario = await exigirUsuario();
  const { q } = await searchParams;
  const busca = typeof q === "string" ? q : "";
  const [todas, equipe] = await Promise.all([listarPessoas(), listarEquipe()]);
  const encontradas = filtrarPessoas(todas, busca);
  const casais = await listarCasais(equipe);
  const equipePorFicha = new Map(
    equipe.filter((m) => m.pessoa_id).map((m) => [m.pessoa_id!, rotuloDaEquipe(m, casais)])
  );
  const convite = [
    "Olá! Tudo bem?",
    "",
    "A Aliança Cristã Curitiba criou o cadastro de membros, para a gente ter o seu contato sempre certinho e cuidar de cada um de perto.",
    "",
    `É rapidinho e você só preenche uma vez: ${obterUrlSite()}/membros`,
    "",
    "Se tiver alguma dificuldade, é só responder esta mensagem. Deus abençoe!",
  ].join("\n");

  return (
    <>
      <Titulo>Pessoas</Titulo>
      {usuario.papel === "responsavel" && <Abas itens={ABAS_PESSOAS} atual="/equipe/pessoas" />}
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
        <ul className="flex flex-col gap-3 lg:grid lg:grid-cols-2 xl:grid-cols-3">
          {encontradas.slice(0, LIMITE).map((p) => (
            <li key={p.id}>
              <CartaoPessoa pessoa={p} foto={enderecoDaFoto(p)} equipe={equipePorFicha.get(p.id)} />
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
