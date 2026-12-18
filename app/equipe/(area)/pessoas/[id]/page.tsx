import Link from "next/link";
import { notFound } from "next/navigation";
import { trocarFoto } from "@/app/actions/equipe/fotos";
import { Contatos, LinkMapa } from "@/components/equipe/contatos";
import { FotoDaFicha } from "@/components/equipe/EscolherFoto";
import { BlocoFicha, EtiquetasDaPessoa } from "@/components/equipe/fichas";
import { CartaoVisita, Dado, Secao, Vazio } from "@/components/equipe/layout";
import { classeBotao, classeVoltar } from "@/components/ui/estilos";
import { hojeNaIgreja, idade } from "@/lib/equipe/datas";
import { enderecoDaFoto } from "@/lib/equipe/fotos";
import { impedimento } from "@/lib/equipe/mensagensAniversario";
import { obterPessoa } from "@/lib/equipe/pessoas";
import { exigirUsuario } from "@/lib/equipe/sessao";
import { enderecoDaPessoa, primeiroNome } from "@/lib/equipe/tipos";
import { listarEquipe, listarRelatos, listarVisitas } from "@/lib/equipe/visitas";
import { adicionarVoluntario } from "@/app/actions/equipe/voluntarios";
import { FormularioAcao } from "@/components/equipe/formularios";
import { listarCasais } from "@/lib/equipe/casais";
import { rotuloDaEquipe } from "@/lib/equipe/ligacao";
import { formatarCelular } from "@/lib/notificacao/fichaVisitante";
import {
  COMO_CONHECEU_ROTULOS,
  ESTADO_CIVIL_ROTULOS,
  TIPO_MORADIA_ROTULOS,
} from "@/lib/validacao/visitanteSchema";

const dataCurta = (dia: string) => dia.split("-").reverse().join("/");

export default async function PaginaPessoa({
  params,
  searchParams,
}: PageProps<"/equipe/pessoas/[id]">) {
  const usuario = await exigirUsuario();
  const pessoa = await obterPessoa((await params).id);
  if (!pessoa) notFound();

  const { aviso } = await searchParams;
  const hoje = hojeNaIgreja();
  const visitas = (await listarVisitas({ pessoaId: pessoa.id })).reverse();
  const relatos = await listarRelatos(visitas.map((v) => v.id));
  const endereco = enderecoDaPessoa(pessoa);
  const motivo = impedimento(pessoa);
  const responsavel = usuario.papel === "responsavel";
  const equipe = await listarEquipe();
  const daEquipe = equipe.find((m) => m.pessoa_id === pessoa.id) ?? null;
  const rotuloEquipe = daEquipe && rotuloDaEquipe(daEquipe, await listarCasais(equipe));
  // Mesmo celular já na equipe, sem ficha ligada: ligar pela tela Equipe, não criar outro acesso.
  const celularNaEquipe = !daEquipe && pessoa.celular ? equipe.find((m) => m.celular === pessoa.celular) : null;

  const comoConheceu =
    pessoa.como_conheceu &&
    (pessoa.como_conheceu === "outro" && pessoa.como_conheceu_outro
      ? `Outro — ${pessoa.como_conheceu_outro}`
      : COMO_CONHECEU_ROTULOS[pessoa.como_conheceu]);

  const nascimento =
    pessoa.data_nascimento && `${dataCurta(pessoa.data_nascimento)} · ${idade(pessoa.data_nascimento, hoje)} anos`;

  return (
    <>
      <Link href="/equipe/pessoas" className={classeVoltar}>
        <span aria-hidden="true" className="text-xl leading-none">‹</span> Pessoas
      </Link>
      {aviso === "salva" && (
        <p role="status" className="rounded-md border-2 border-ink bg-accent-soft px-4 py-3">
          Ficha salva.
        </p>
      )}

      <header className="flex items-start gap-4">
        <FotoDaFicha
          pessoa={pessoa}
          foto={enderecoDaFoto(pessoa)}
          podeTrocar={responsavel}
          acao={trocarFoto}
          ocultos={{ pessoaId: pessoa.id }}
        />
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="text-3xl font-semibold break-words text-ink">{pessoa.nome}</h1>
          <EtiquetasDaPessoa pessoa={pessoa} equipe={rotuloEquipe} />
          {nascimento && <p className="text-base text-ink-muted">Nascimento: {nascimento}</p>}
        </div>
      </header>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-3 lg:flex lg:flex-wrap">
        {responsavel && (
          <Link href={`/equipe/visitas/nova?pessoa=${pessoa.id}`} className={classeBotao()}>
            Pedir visita
          </Link>
        )}
        {responsavel && (
          <Link href={`/equipe/pessoas/${pessoa.id}/editar`} className={classeBotao("secundario")}>
            Editar ficha
          </Link>
        )}
      </div>

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-3 lg:items-start">
        <BlocoFicha titulo="Contato">
          <p className="text-xl font-semibold text-ink">
            {pessoa.celular ? formatarCelular(pessoa.celular) : "Celular não informado"}
          </p>
          {pessoa.email && <p className="break-words">{pessoa.email}</p>}
          <Contatos celular={pessoa.celular} nome={primeiroNome(pessoa.nome)} />
        </BlocoFicha>

        {endereco && (
          <BlocoFicha titulo="Endereço">
            <p>{endereco}</p>
            {pessoa.tipo_moradia && <p className="text-ink-muted">{TIPO_MORADIA_ROTULOS[pessoa.tipo_moradia]}</p>}
            <LinkMapa endereco={endereco} />
          </BlocoFicha>
        )}

        <BlocoFicha titulo="Com a igreja">
          <dl className="flex flex-col gap-3">
            <Dado rotulo="Estado civil">
              {pessoa.estado_civil && ESTADO_CIVIL_ROTULOS[pessoa.estado_civil]}
            </Dado>
            <Dado rotulo="Como conheceu a igreja">{comoConheceu}</Dado>
            <Dado rotulo="Convidado por">{pessoa.convidado_por}</Dado>
            <Dado rotulo="Pedido de oração">{pessoa.pedido_oracao}</Dado>
            <Dado rotulo="Observações">{pessoa.observacoes}</Dado>
            <Dado rotulo="Mensagem de aniversário">{motivo ?? "Recebe"}</Dado>
          </dl>
        </BlocoFicha>
      </div>

      {responsavel && !daEquipe && (
        <Secao titulo="Equipe">
          {celularNaEquipe ? (
            <p>
              Este celular já está na equipe como {celularNaEquipe.nome}. Para ligar esta ficha, abra{" "}
              <Link href="/equipe/voluntarios" className="underline underline-offset-4">
                Equipe
              </Link>{" "}
              e use &ldquo;Ligar à ficha&rdquo;.
            </p>
          ) : (
            <>
              <p className="text-base text-ink-muted">
                Dá acesso à área da equipe como responsável, com os dados desta ficha. A senha aparece uma vez só.
                Casais visitadores entram pela tela{" "}
                <Link href="/equipe/casais" className="underline underline-offset-4">
                  Casais visitadores
                </Link>
                .
              </p>
              <FormularioAcao
                acao={adicionarVoluntario}
                botao="Adicionar à equipe como responsável"
                variante="secundario"
                ocultos={{ pessoaId: pessoa.id }}
              />
            </>
          )}
        </Secao>
      )}

      <Secao titulo="Visitas">
        {visitas.length === 0 && <Vazio>Nenhuma visita ainda.</Vazio>}
        {visitas.map((visita) => (
          <div key={visita.id} className="flex flex-col gap-2">
            <CartaoVisita visita={visita} hoje={hoje} />
            {relatos
              .filter((r) => r.visita_id === visita.id && (r.texto || r.proximo_passo))
              .map((r) => (
                <p key={r.id} className="whitespace-pre-line rounded-md bg-white p-4 text-base">
                  {[r.texto, r.proximo_passo && `Próximo passo: ${r.proximo_passo}`]
                    .filter(Boolean)
                    .join("\n")}
                </p>
              ))}
          </div>
        ))}
      </Secao>
    </>
  );
}
