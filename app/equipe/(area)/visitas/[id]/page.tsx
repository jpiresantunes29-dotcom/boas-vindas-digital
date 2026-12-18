import Link from "next/link";
import { notFound } from "next/navigation";
import {
  cancelarVisita,
  confirmarHorario,
  decidirMudanca,
  escolherCasal,
} from "@/app/actions/equipe/visitas";
import { AcoesDoCasal } from "@/components/equipe/AcoesDoCasal";
import { FichaDaVisita } from "@/components/equipe/FichaDaVisita";
import { FormularioAcao } from "@/components/equipe/formularios";
import { Cartao, Dado, Secao, Titulo } from "@/components/equipe/layout";
import { classeBotao, classeInput } from "@/components/ui/estilos";
import { Campo } from "@/components/ui/Campo";
import { linkWhatsApp } from "@/lib/config/igreja";
import { casalDe, listarCasais } from "@/lib/equipe/casais";
import { hojeNaIgreja } from "@/lib/equipe/datas";
import { exigirUsuario } from "@/lib/equipe/sessao";
import { quandoFalado } from "@/lib/equipe/textosPedidos";
import {
  nomeDoCasal,
  primeiroNome,
  RESULTADO_ROTULOS,
  type Casal,
  type VisitaCompleta,
} from "@/lib/equipe/tipos";
import { listarEquipe, listarPedidosDeMudanca, listarRelatos, obterVisita } from "@/lib/equipe/visitas";

export const maxDuration = 60;

const AVISOS: Record<string, string> = {
  pedido: "Pedido criado. Os casais estão sendo avisados pelo WhatsApp.",
  ja_existe: "Esta pessoa já tem um pedido de visita em andamento. É este aqui.",
  alterada: "Mudança salva. O casal está sendo avisado pelo WhatsApp.",
  cancelada: "Visita cancelada. Quem ia está sendo avisado pelo WhatsApp.",
  relato: "Relato salvo. Obrigado!",
};

const SITUACOES_PEDIDO = { pendente: "esperando", aprovado: "aprovado", recusado: "recusado" };

export default async function PaginaVisita({
  params,
  searchParams,
}: PageProps<"/equipe/visitas/[id]">) {
  const usuario = await exigirUsuario();
  const visita = await obterVisita((await params).id);
  if (!visita) notFound();

  const [relatos, pedidos, equipe, casais] = await Promise.all([
    listarRelatos([visita.id]),
    listarPedidosDeMudanca(visita.id),
    listarEquipe(),
    listarCasais(),
  ]);
  const { aviso } = await searchParams;
  const nomeDe = (id: string | null) => equipe.find((m) => m.id === id)?.nome ?? "Pessoa removida";

  const hoje = hojeNaIgreja();
  const responsavel = usuario.papel === "responsavel";
  const meuCasal = casalDe(casais, usuario.id);
  const ehNossa = Boolean(meuCasal && visita.casal_id === meuCasal.id);
  const encerrada = visita.situacao === "realizada" || visita.situacao === "cancelada";

  return (
    <>
      <Titulo voltar="/equipe">Visita a {visita.pessoa.nome}</Titulo>

      {typeof aviso === "string" && AVISOS[aviso] && (
        <p role="status" className="rounded-md border-2 border-ink bg-accent-soft px-4 py-3">
          {AVISOS[aviso]}
        </p>
      )}

      {(ehNossa || (visita.situacao === "aguardando" && meuCasal?.ativo)) && (
        <AcoesDoCasal
          identidade={{ visitaId: visita.id }}
          situacao={visita.situacao}
          data={visita.data}
          hora={visita.hora}
          hoje={hoje}
          nomePessoa={primeiroNome(visita.pessoa.nome)}
          podeAssumir={Boolean(meuCasal?.ativo)}
          podeCuidar={ehNossa}
        />
      )}

      <FichaDaVisita visita={visita} hoje={hoje} />
      <Link href={`/equipe/pessoas/${visita.pessoa.id}`} className={classeBotao("secundario")}>
        Ver ficha completa
      </Link>

      {responsavel && !encerrada && <EscolherCasal visita={visita} casais={casais} />}
      {responsavel && visita.situacao === "marcada" && <Confirmacao visita={visita} />}

      {relatos.length > 0 && (
        <Secao titulo="Como foi">
          {relatos.map((r) => (
            <Cartao key={r.id}>
              <p className="font-semibold">{RESULTADO_ROTULOS[r.resultado]}</p>
              <dl className="flex flex-col gap-3">
                <Dado rotulo="Anotação">{r.texto}</Dado>
                <Dado rotulo="Próximo passo">{r.proximo_passo}</Dado>
              </dl>
              <p className="text-base text-ink-muted">Escrito por {nomeDe(r.equipe_id)}</p>
            </Cartao>
          ))}
        </Secao>
      )}

      {pedidos.length > 0 && responsavel && (
        <Secao titulo="Pedidos de mudança">
          {pedidos.map((p) => (
            <Cartao key={p.id}>
              <p>
                <strong>{nomeDe(p.equipe_id)}</strong>: {p.texto}
              </p>
              <p className="text-base text-ink-muted">Situação: {SITUACOES_PEDIDO[p.situacao]}</p>
              {p.situacao === "pendente" && (
                <>
                  <FormularioAcao acao={decidirMudanca} botao="Aprovar" ocultos={{ pedidoId: p.id, decisao: "aprovado" }} />
                  <FormularioAcao
                    acao={decidirMudanca}
                    botao="Recusar"
                    variante="perigo"
                    ocultos={{ pedidoId: p.id, decisao: "recusado" }}
                  />
                </>
              )}
            </Cartao>
          ))}
        </Secao>
      )}

      {responsavel && !encerrada && (
        <Secao titulo="Mudar esta visita">
          <Link href={`/equipe/visitas/${visita.id}/editar`} className={classeBotao()}>
            Mudar dia, endereço ou casal
          </Link>
          <details>
            <summary className="cursor-pointer py-3 underline underline-offset-4">Cancelar a visita</summary>
            <FormularioAcao
              acao={cancelarVisita}
              botao="Sim, cancelar a visita"
              variante="perigo"
              ocultos={{ visitaId: visita.id }}
            />
          </details>
        </Secao>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// O responsável escolhe o casal (quando ninguém assumiu, ou para trocar)
// ---------------------------------------------------------------------------

function EscolherCasal({ visita, casais }: { visita: VisitaCompleta; casais: Casal[] }) {
  const ativos = casais.filter((c) => c.ativo && c.id !== visita.casal_id);
  if (ativos.length === 0) {
    return visita.situacao === "aguardando" ? (
      <Secao titulo="Escolher o casal">
        <p>
          Nenhum casal cadastrado ainda.{" "}
          <Link href="/equipe/casais" className="underline underline-offset-4">
            Cadastrar casais
          </Link>
        </p>
      </Secao>
    ) : null;
  }
  return (
    <Secao
      titulo={visita.casal ? "Trocar o casal" : "Escolher o casal"}
      descricao={
        visita.casal
          ? `Hoje quem vai é ${nomeDoCasal(visita.casal)}.`
          : "Ninguém assumiu ainda? Escolha um casal e ele é avisado na hora."
      }
    >
      <FormularioAcao acao={escolherCasal} botao={visita.casal ? "Trocar o casal" : "Escolher este casal"} variante="secundario" ocultos={{ visitaId: visita.id }}>
        <Campo id="casalId" rotulo="Casal">
          <select id="casalId" name="casalId" className={classeInput} defaultValue="">
            <option value="" disabled>
              Escolha…
            </option>
            {ativos.map((c) => (
              <option key={c.id} value={c.id}>
                {nomeDoCasal(c)}
              </option>
            ))}
          </select>
        </Campo>
      </FormularioAcao>
    </Secao>
  );
}

// ---------------------------------------------------------------------------
// Confirmação do horário com quem vai ser visitado
// ---------------------------------------------------------------------------

function Confirmacao({ visita }: { visita: VisitaCompleta }) {
  const { pessoa } = visita;
  if (!visita.data || !visita.hora) return null;
  const texto = `Olá, ${primeiroNome(pessoa.nome)}! Aqui é da Aliança Cristã Curitiba. Podemos visitar você ${quandoFalado(visita.data, visita.hora)}?`;

  return (
    <Secao titulo="Confirmar com a pessoa">
      {pessoa.celular ? (
        <a
          href={`${linkWhatsApp(`55${pessoa.celular}`)}?text=${encodeURIComponent(texto)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={classeBotao("secundario")}
        >
          Perguntar pelo WhatsApp
        </a>
      ) : (
        <p>Esta pessoa não tem celular na ficha.</p>
      )}
      <FormularioAcao
        acao={confirmarHorario}
        botao="A pessoa confirmou o horário"
        variante="secundario"
        ocultos={{ visitaId: visita.id }}
      />
    </Secao>
  );
}
