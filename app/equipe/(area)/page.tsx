import type { Metadata } from "next";
import Link from "next/link";
import { dispensarPedido } from "@/app/actions/equipe/visitas";
import { FormularioAcao } from "@/components/equipe/formularios";
import { Cartao, CartaoVisita, Numero, Secao, Titulo, Vazio } from "@/components/equipe/layout";
import { classeBotao } from "@/components/ui/estilos";
import { listarAniversariantes } from "@/lib/equipe/aniversarios";
import { casalDe, listarCasais } from "@/lib/equipe/casais";
import { diaPorExtenso, hojeNaIgreja, somarDias } from "@/lib/equipe/datas";
import { exigirUsuario } from "@/lib/equipe/sessao";
import {
  nomeDoCasal,
  SITUACOES_ABERTAS,
  SITUACOES_EM_ANDAMENTO,
  type MembroEquipe,
  type VisitaCompleta,
} from "@/lib/equipe/tipos";
import { listarPedidosDeMudanca, listarPedidosNovos, listarVisitas } from "@/lib/equipe/visitas";

export const metadata: Metadata = { title: "Início" };


export default async function PaginaInicio() {
  const usuario = await exigirUsuario();
  const hoje = hojeNaIgreja();
  return usuario.papel === "responsavel" ? (
    <InicioResponsavel hoje={hoje} />
  ) : (
    <MinhasVisitas usuario={usuario} hoje={hoje} />
  );
}

function Lista({ visitas, hoje }: { visitas: VisitaCompleta[]; hoje: string }) {
  return visitas.map((v) => <CartaoVisita key={v.id} visita={v} hoje={hoje} />);
}

const comDia = (v: VisitaCompleta) => Boolean(v.data && v.hora);

// ---------------------------------------------------------------------------
// Visitador
// ---------------------------------------------------------------------------

async function MinhasVisitas({ usuario, hoje }: { usuario: MembroEquipe; hoje: string }) {
  const [visitas, casais] = await Promise.all([
    listarVisitas({ situacoes: SITUACOES_EM_ANDAMENTO }),
    listarCasais(),
  ]);
  const casal = casalDe(casais, usuario.id);
  const esperando = visitas.filter((v) => v.situacao === "aguardando");
  const nossas = casal ? visitas.filter((v) => v.casal_id === casal.id) : [];
  const combinar = nossas.filter((v) => !comDia(v));
  const marcadas = nossas.filter((v) => comDia(v) && SITUACOES_ABERTAS.includes(v.situacao));
  const semRelato = marcadas.filter((v) => v.data! < hoje);
  const proximas = marcadas.filter((v) => v.data! >= hoje);

  return (
    <>
      <Titulo>Minhas visitas</Titulo>
      {casal ? (
        <p className="text-center">
          Vocês são o casal <strong>{nomeDoCasal(casal)}</strong>.
        </p>
      ) : (
        <Vazio>Você ainda não está em um casal visitador. Fale com o responsável.</Vazio>
      )}

      {casal?.ativo && (
        <Secao
          titulo={`Pedidos esperando um casal (${esperando.length})`}
          descricao="Abra o pedido e toque em “Nós vamos” para ficar com a visita."
        >
          {esperando.length ? <Lista visitas={esperando} hoje={hoje} /> : <Vazio>Nenhum pedido esperando.</Vazio>}
        </Secao>
      )}
      {semRelato.length > 0 && (
        <Secao titulo="Conte como foi" descricao="Visitas que já passaram.">
          <Lista visitas={semRelato} hoje={hoje} />
        </Secao>
      )}
      {combinar.length > 0 && (
        <Secao titulo="Combinar o dia" descricao="Falem com a pessoa e marquem o dia na visita.">
          <Lista visitas={combinar} hoje={hoje} />
        </Secao>
      )}
      {casal && (
        <Secao titulo="Próximas visitas de vocês">
          {proximas.length ? <Lista visitas={proximas} hoje={hoje} /> : <Vazio>Nenhuma visita marcada.</Vazio>}
        </Secao>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Responsável
// ---------------------------------------------------------------------------

async function InicioResponsavel({ hoje }: { hoje: string }) {
  const mes = hoje.slice(0, 7);
  const [fichas, mudancas, visitas, feitasNoMes, aniversariantes] = await Promise.all([
    listarPedidosNovos(),
    listarPedidosDeMudanca(),
    listarVisitas({ situacoes: SITUACOES_EM_ANDAMENTO }),
    listarVisitas({ de: `${mes}-01`, ate: hoje, situacoes: ["realizada"] }),
    listarAniversariantes(hoje, hoje),
  ]);

  const pedidos = visitas.filter((v) => !comDia(v) && v.situacao !== "remarcar");
  const esperando = pedidos.filter((v) => v.situacao === "aguardando");
  const semana = visitas.filter(
    (v) => comDia(v) && SITUACOES_ABERTAS.includes(v.situacao) && v.data! >= hoje && v.data! <= somarDias(hoje, 6)
  );
  const atencao = visitas.filter(
    (v) =>
      v.situacao === "remarcar" ||
      (v.situacao === "aguardando" && Boolean(v.alerta_pastor_em)) ||
      (comDia(v) && SITUACOES_ABERTAS.includes(v.situacao) && v.data! < hoje) ||
      mudancas.some((m) => m.visita_id === v.id)
  );

  return (
    <>
      <Titulo>Início</Titulo>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Numero valor={esperando.length} rotulo="pedido(s) esperando casal" href="#pedidos" destaque={esperando.length > 0} />
        <Numero valor={semana.length} rotulo="visita(s) nesta semana" href="#semana" />
        <Numero valor={aniversariantes.length} rotulo="aniversário(s) hoje" href="/equipe/aniversarios" />
        <Numero valor={feitasNoMes.length} rotulo="visita(s) feita(s) no mês" href="/equipe/agenda" />
      </div>

      <Link href="/equipe/visitas/nova" className={classeBotao()}>
        Pedir visita
      </Link>

      {atencao.length > 0 && (
        <Secao
          titulo={`Precisam de você (${atencao.length})`}
          descricao="Pedidos há 3 dias sem casal, com pedido de mudança ou que já passaram sem relato."
        >
          <Lista visitas={atencao} hoje={hoje} />
        </Secao>
      )}

      <div id="pedidos" className="scroll-mt-4" />
      <Secao titulo={`Pedidos de visita (${pedidos.length})`} descricao="Esperando um casal ou com o casal combinando o dia.">
        {pedidos.length ? <Lista visitas={pedidos} hoje={hoje} /> : <Vazio>Nenhum pedido em andamento.</Vazio>}
      </Secao>

      {fichas.length > 0 && (
        <Secao titulo={`Fichas que pediram visita (${fichas.length})`} descricao="Ainda sem pedido aberto.">
          {fichas.map((p) => (
            <Cartao key={p.id}>
              <p>
                <strong>{p.nome}</strong>
                <br />
                <span className="text-base">Pediu visita {diaPorExtenso(hojeNaIgreja(new Date(p.pediu_visita_em!)))}</span>
              </p>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-3 lg:flex lg:flex-wrap">
                <Link href={`/equipe/visitas/nova?pessoa=${p.id}`} className={classeBotao()}>
                  Enviar aos casais
                </Link>
                <Link href={`/equipe/pessoas/${p.id}`} className={classeBotao("secundario")}>
                  Ver ficha
                </Link>
              </div>
              <details>
                <summary className="cursor-pointer py-3 underline underline-offset-4">Não precisa de visita</summary>
                <FormularioAcao acao={dispensarPedido} botao="Sim, tirar da lista" variante="perigo" ocultos={{ pessoaId: p.id }} />
              </details>
            </Cartao>
          ))}
        </Secao>
      )}

      <div id="semana" className="scroll-mt-4" />
      <Secao titulo="Visitas desta semana">
        {semana.length ? <Lista visitas={semana} hoje={hoje} /> : <Vazio>Nenhuma visita nos próximos 7 dias.</Vazio>}
        <Link href="/equipe/agenda" className={classeBotao("secundario")}>
          Ver a agenda completa
        </Link>
      </Secao>
    </>
  );
}
