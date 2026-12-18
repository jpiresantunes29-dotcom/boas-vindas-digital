import type { Metadata } from "next";
import Link from "next/link";
import { adicionarVoluntario, alterarVoluntario } from "@/app/actions/equipe/voluntarios";
import { FormularioAcao } from "@/components/equipe/formularios";
import { Iniciais } from "@/components/equipe/fichas";
import { Abas, Cartao, Secao, Titulo } from "@/components/equipe/layout";
import { ABAS_PESSOAS } from "@/lib/equipe/telas";
import { enderecoDaFoto } from "@/lib/equipe/fotos";
import { Campo } from "@/components/ui/Campo";
import { classeBotao, classeInput } from "@/components/ui/estilos";
import { exigirResponsavel } from "@/lib/equipe/sessao";
import { descreverPapel, protegido } from "@/lib/equipe/tipos";
import { casalDe, listarCasais } from "@/lib/equipe/casais";
import { listarEquipe } from "@/lib/equipe/visitas";
import { obterUrlSite } from "@/lib/seo/siteUrl";

export const metadata: Metadata = { title: "Equipe" };

export default async function PaginaVoluntarios() {
  await exigirResponsavel();
  const equipe = await listarEquipe();
  const casais = await listarCasais(equipe);
  const conviteEquipe = [
    "Olá! Tudo bem?",
    "",
    "Você faz parte da equipe da Aliança Cristã Curitiba e agora tem acesso à área da equipe, onde ficam as fichas das pessoas e a agenda de visitas.",
    "",
    `Para entrar: ${obterUrlSite()}/equipe/entrar`,
    "",
    "Use o seu celular com DDD e a senha de 6 números que você recebeu. Se esquecer a senha, é só pedir uma nova ao responsável.",
    "",
    "Deus abençoe!",
  ].join("\n");

  return (
    <>
      <Titulo>Pessoas</Titulo>
      <Abas itens={ABAS_PESSOAS} atual="/equipe/voluntarios" />
      <p className="text-base text-ink-muted">Quem entra nesta área: responsáveis e os casais visitadores.</p>

      <Secao titulo={`Pessoas da equipe (${equipe.length})`}>
        {equipe.map((m) => {
          const responsavel = m.papel === "responsavel";
          const operacao = (valor: string, botao: string, perigo = false) => (
            <FormularioAcao
              key={valor}
              acao={alterarVoluntario}
              botao={botao}
              variante={perigo ? "perigo" : "secundario"}
              ocultos={{ equipeId: m.id, operacao: valor }}
            />
          );
          return (
            <Cartao key={m.id}>
              <div className="flex items-start gap-4">
                <Iniciais pessoa={{ nome: m.nome, tipo: "membro" }} foto={enderecoDaFoto(m, "equipe")} />
                <p>
                  <strong>{m.nome}</strong>
                  <br />
                  {descreverPapel(m)}
                  {!m.ativo && " | Desativado"}
                  <br />
                  <span className="text-base">{m.celular}</span>
                </p>
              </div>
              <details>
                <summary className="cursor-pointer py-3 underline underline-offset-4">
                  Mudar
                </summary>
                <div className="flex flex-col gap-3">
                  {m.ativo && operacao("senha", "Criar senha nova")}
                  {!protegido(m) &&
                    (responsavel
                      ? casalDe(casais, m.id) && operacao("tornarVisitador", "Passar para visitador")
                      : operacao("tornarResponsavel", "Passar para responsável"))}
                  {!protegido(m) &&
                    (m.ativo
                      ? operacao("desativar", "Desativar o acesso", true)
                      : operacao("reativar", "Reativar o acesso"))}
                </div>
              </details>
            </Cartao>
          );
        })}
      </Secao>

      <Secao
        titulo="Adicionar uma pessoa"
        descricao="A senha aparece uma vez só, logo depois de adicionar. Anote ou entregue na hora."
      >
        <FormularioAcao acao={adicionarVoluntario} botao="Adicionar">
          <Campo id="nome" rotulo="Nome">
            <input id="nome" name="nome" className={classeInput} />
          </Campo>
          <Campo id="celular" rotulo="Celular com DDD">
            <input id="celular" name="celular" type="tel" className={classeInput} />
          </Campo>
          <input type="hidden" name="papel" value="responsavel" />
          <p className="text-base text-ink-muted">
            Aqui entram os responsáveis. Visitadores entram em casal, na tela{" "}
            <Link href="/equipe/casais" className="underline underline-offset-4">
              Casais visitadores
            </Link>
            .
          </p>
        </FormularioAcao>
      </Secao>

      <Secao
        titulo="Convidar para a área da equipe"
        descricao="Mande para quem já foi adicionado. A senha vai separada, na hora em que você adiciona a pessoa."
      >
        <a
          href={`https://wa.me/?text=${encodeURIComponent(conviteEquipe)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={classeBotao("secundario")}
        >
          Enviar o link da área da equipe
        </a>
      </Secao>

      <Secao titulo="Cópia de segurança">
        <p>Baixe uma cópia dos dados uma vez por semana e guarde em lugar seguro.</p>
        {/* <a> comum: um <Link> tentaria carregar o arquivo antes do toque. */}
        <a href="/equipe/copia" download className={classeBotao("secundario")}>
          Baixar cópia dos dados
        </a>
      </Secao>
    </>
  );
}
