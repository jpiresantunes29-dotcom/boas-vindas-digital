import Link from "next/link";
import { dispensarPedido } from "@/app/actions/equipe/visitas";
import { FormularioAcao } from "@/components/equipe/formularios";
import { Cartao, CartaoVisita, Secao, Titulo, Vazio } from "@/components/equipe/layout";
import { classeBotao } from "@/components/ui/estilos";
import { listarAniversariantes } from "@/lib/equipe/aniversarios";
import { diaPorExtenso, hojeNaIgreja, somarDias } from "@/lib/equipe/datas";
import { exigirUsuario } from "@/lib/equipe/sessao";
import { SITUACOES_ABERTAS, type MembroEquipe, type VisitaCompleta } from "@/lib/equipe/tipos";
import { listarPedidosDeMudanca, listarPedidosNovos, listarVisitas } from "@/lib/equipe/visitas";

export default async function PaginaInicio() {
  const usuario = await exigirUsuario();
  const hoje = hojeNaIgreja();
  return usuario.papel === "responsavel" ? (
    <InicioResponsavel hoje={hoje} />
  ) : (
    <MinhasVisitas usuario={usuario} hoje={hoje} />
  );
}

// ---------------------------------------------------------------------------
// Visitador
// ---------------------------------------------------------------------------

function Lista({ visitas, hoje }: { visitas: VisitaCompleta[]; hoje: string }) {
  return visitas.map((v) => <CartaoVisita key={v.id} visita={v} hoje={hoje} />);
}

async function MinhasVisitas({ usuario, hoje }: { usuario: MembroEquipe; hoje: string }) {
  const minhas = (await listarVisitas({ situacoes: SITUACOES_ABERTAS })).filter((v) =>
    v.equipe.some((e) => e.equipe_id === usuario.id)
  );
  const proximas = minhas.filter((v) => v.data >= hoje);
  // Já passaram e ainda não têm relato.
  const semRelato = minhas.filter((v) => v.data < hoje);

  return (
    <>
      <Titulo>Minhas visitas</Titulo>
      {semRelato.length > 0 && (
        <Secao titulo="Conte como foi">
          <Lista visitas={semRelato} hoje={hoje} />
        </Secao>
      )}
      <Secao titulo="Próxima visita">
        {proximas.length ? (
          <Lista visitas={proximas.slice(0, 1)} hoje={hoje} />
        ) : (
          <Vazio>Você não tem visita marcada.</Vazio>
        )}
      </Secao>
      {proximas.length > 1 && (
        <Secao titulo="Depois">
          <Lista visitas={proximas.slice(1)} hoje={hoje} />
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
  const [pedidos, mudancas, visitas, feitasNoMes, aniversariantes] = await Promise.all([
    listarPedidosNovos(),
    listarPedidosDeMudanca(),
    listarVisitas({ situacoes: [...SITUACOES_ABERTAS, "remarcar"] }),
    listarVisitas({ de: `${mes}-01`, ate: hoje, situacoes: ["realizada"] }),
    listarAniversariantes(hoje, hoje),
  ]);

  const abertas = visitas.filter((v) => SITUACOES_ABERTAS.includes(v.situacao));
  const semana = abertas.filter((v) => v.data >= hoje && v.data <= somarDias(hoje, 6));
  const atencao = visitas.filter(
    (v) =>
      v.situacao === "remarcar" ||
      (SITUACOES_ABERTAS.includes(v.situacao) &&
        (v.data < hoje ||
          v.equipe.some((e) => e.resposta === "nao_posso") ||
          mudancas.some((m) => m.visita_id === v.id)))
  );

  return (
    <>
      <Titulo>Início</Titulo>

      <Link href="/equipe/visitas/nova" className={classeBotao()}>
        Marcar visita
      </Link>

      <Secao titulo={`Pedidos novos (${pedidos.length})`}>
        {pedidos.length === 0 && <Vazio>Nenhum pedido esperando.</Vazio>}
        {pedidos.map((p) => (
          <Cartao key={p.id}>
            <p>
              <strong>{p.nome}</strong>
              <br />
              <span className="text-base">
                Pediu visita {diaPorExtenso(hojeNaIgreja(new Date(p.pediu_visita_em!)))}
              </span>
            </p>
            <Link href={`/equipe/visitas/nova?pessoa=${p.id}`} className={classeBotao()}>
              Marcar visita
            </Link>
            <Link href={`/equipe/pessoas/${p.id}`} className={classeBotao("secundario")}>
              Ver ficha
            </Link>
            <details>
              <summary className="cursor-pointer py-3 underline underline-offset-4">
                Não precisa marcar
              </summary>
              <FormularioAcao
                acao={dispensarPedido}
                botao="Sim, tirar da lista"
                variante="perigo"
                ocultos={{ pessoaId: p.id }}
              />
            </details>
          </Cartao>
        ))}
      </Secao>

      {atencao.length > 0 && (
        <Secao titulo="Precisam de você">
          <p className="text-base">
            Para remarcar, com pedido de mudança, com alguém que não pode ou sem relato.
          </p>
          <Lista visitas={atencao} hoje={hoje} />
        </Secao>
      )}

      <Secao titulo="Visitas desta semana">
        {semana.length ? (
          <Lista visitas={semana} hoje={hoje} />
        ) : (
          <Vazio>Nenhuma visita nos próximos 7 dias.</Vazio>
        )}
      </Secao>

      <Secao titulo="Aniversariantes de hoje">
        {aniversariantes.length ? (
          <p>{aniversariantes.map((a) => a.pessoa.nome).join(", ")}</p>
        ) : (
          <Vazio>Ninguém faz aniversário hoje.</Vazio>
        )}
        <Link href="/equipe/aniversarios" className={classeBotao("secundario")}>
          Ver aniversários
        </Link>
      </Secao>

      <Secao titulo="Resumo do mês">
        <ul className="list-disc pl-6">
          <li>{feitasNoMes.length} visita(s) feita(s)</li>
          <li>{abertas.length} marcada(s) por fazer</li>
          <li>{pedidos.length} pedido(s) esperando</li>
        </ul>
      </Secao>
    </>
  );
}
