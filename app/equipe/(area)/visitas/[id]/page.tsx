import Link from "next/link";
import { notFound } from "next/navigation";
import {
  cancelarVisita,
  confirmarHorario,
  decidirMudanca,
  pedirMudanca,
  registrarRelato,
  responderVisita,
} from "@/app/actions/equipe/visitas";
import { Contatos, LinkMapa } from "@/components/equipe/contatos";
import { Iniciais } from "@/components/equipe/fichas";
import { FormularioAcao } from "@/components/equipe/formularios";
import { enderecoDaFoto } from "@/lib/equipe/fotos";
import { Cartao, Dado, Secao, Situacao, Titulo } from "@/components/equipe/layout";
import { Campo } from "@/components/ui/Campo";
import { classeBotao, classeTextarea } from "@/components/ui/estilos";
import { linkWhatsApp } from "@/lib/config/igreja";
import { diaPorExtenso, hojeNaIgreja, horaCurta } from "@/lib/equipe/datas";
import { exigirUsuario } from "@/lib/equipe/sessao";
import {
  primeiroNome,
  RESULTADO_ROTULOS,
  SITUACOES_ABERTAS,
  type Resposta,
  type ResultadoRelato,
  type VisitaCompleta,
} from "@/lib/equipe/tipos";
import { listarEquipe, listarPedidosDeMudanca, listarRelatos, obterVisita } from "@/lib/equipe/visitas";

export const maxDuration = 60;

const AVISOS: Record<string, string> = {
  marcada: "Visita marcada. Quem vai está sendo avisado pelo WhatsApp.",
  alterada: "Mudança salva. Quem vai está sendo avisado pelo WhatsApp.",
  cancelada: "Visita cancelada. Quem ia está sendo avisado pelo WhatsApp.",
  relato: "Relato salvo. Obrigado!",
};

const RESPOSTAS: Record<Resposta, string> = {
  pendente: "ainda não respondeu",
  vou: "vai",
  nao_posso: "não pode ir",
};

const SITUACOES_PEDIDO = { pendente: "esperando", aprovado: "aprovado", recusado: "recusado" };

export default async function PaginaVisita({
  params,
  searchParams,
}: PageProps<"/equipe/visitas/[id]">) {
  const usuario = await exigirUsuario();
  const visita = await obterVisita((await params).id);
  if (!visita) notFound();

  const [relatos, pedidos, equipe] = await Promise.all([
    listarRelatos([visita.id]),
    listarPedidosDeMudanca(visita.id),
    listarEquipe(),
  ]);
  const { aviso } = await searchParams;
  const nomeDe = (id: string | null) => equipe.find((m) => m.id === id)?.nome ?? "Pessoa removida";

  const responsavel = usuario.papel === "responsavel";
  const minhaEscala = visita.equipe.find((e) => e.equipe_id === usuario.id);
  const aberta = SITUACOES_ABERTAS.includes(visita.situacao);
  const encerrada = visita.situacao === "realizada" || visita.situacao === "cancelada";
  const pessoa = visita.pessoa;

  return (
    <>
      <Titulo voltar="/equipe/agenda">Visita a {pessoa.nome}</Titulo>

      {typeof aviso === "string" && AVISOS[aviso] && (
        <p role="status" className="rounded-xl border-2 border-navy bg-gold-soft px-4 py-3">
          {AVISOS[aviso]}
        </p>
      )}

      {minhaEscala && aberta && (
        <Cartao>
          <p className="text-2xl font-semibold">Você vai a esta visita?</p>
          <p className="first-letter:uppercase">
            {diaPorExtenso(visita.data)}, às {horaCurta(visita.hora)}
          </p>
          <FormularioAcao
            acao={responderVisita}
            botao={minhaEscala.resposta === "vou" ? "✓ Vou" : "Vou"}
            ocultos={{ visitaId: visita.id, resposta: "vou" }}
          />
          <FormularioAcao
            acao={responderVisita}
            botao="Não posso ir"
            variante="perigo"
            ocultos={{ visitaId: visita.id, resposta: "nao_posso" }}
          />
        </Cartao>
      )}

      <Cartao>
        <Situacao situacao={visita.situacao} />
        <p className="text-2xl font-semibold first-letter:uppercase">
          {diaPorExtenso(visita.data)}, às {horaCurta(visita.hora)}
        </p>
        <dl className="flex flex-col gap-3">
          <Dado rotulo="Endereço">{visita.endereco}</Dado>
          <Dado rotulo="Recado para quem vai">{visita.observacao}</Dado>
          <Dado rotulo="Pedido de oração">{pessoa.pedido_oracao}</Dado>
        </dl>
        <LinkMapa endereco={visita.endereco} />
        <Contatos celular={pessoa.celular} nome={primeiroNome(pessoa.nome)} />
        <Link href={`/equipe/pessoas/${pessoa.id}`} className={classeBotao("secundario")}>
          Ver ficha completa
        </Link>
      </Cartao>

      <Secao titulo="Quem vai">
        <ul className="flex flex-col gap-2">
          {visita.equipe.map((e) => (
            <li key={e.equipe_id} className="flex items-center gap-3 rounded-xl bg-cream-2 px-3 py-2">
              <Iniciais
                pessoa={{ nome: e.nome, tipo: "membro" }}
                foto={enderecoDaFoto({ id: e.equipe_id, foto_em: e.foto_em }, "equipe")}
                pequena
              />
              <span>
                <strong>{e.nome}</strong> — {RESPOSTAS[e.resposta]}
              </span>
            </li>
          ))}
        </ul>
      </Secao>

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

      {aberta && visita.data <= hojeNaIgreja() && (responsavel || minhaEscala) && (
        <FormularioRelato visitaId={visita.id} />
      )}

      {pedidos.length > 0 && (
        <Secao titulo="Pedidos de mudança">
          {pedidos.map((p) => (
            <Cartao key={p.id}>
              <p>
                <strong>{nomeDe(p.equipe_id)}</strong>: {p.texto}
              </p>
              <p className="text-base text-ink-muted">Situação: {SITUACOES_PEDIDO[p.situacao]}</p>
              {responsavel && p.situacao === "pendente" && (
                <>
                  <FormularioAcao
                    acao={decidirMudanca}
                    botao="Aprovar"
                    ocultos={{ pedidoId: p.id, decisao: "aprovado" }}
                  />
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

      {!responsavel && !encerrada && (
        <Secao titulo="Precisa mudar algo?">
          <FormularioAcao acao={pedirMudanca} botao="Pedir mudança" ocultos={{ visitaId: visita.id }}>
            <Campo id="texto" rotulo="O que você precisa mudar?" dica="O responsável vai receber o pedido.">
              <textarea id="texto" name="texto" maxLength={500} className={classeTextarea} />
            </Campo>
          </FormularioAcao>
        </Secao>
      )}

      {responsavel && !encerrada && (
        <Secao titulo="Mudar esta visita">
          <Link href={`/equipe/visitas/${visita.id}/editar`} className={classeBotao()}>
            {visita.situacao === "remarcar" ? "Remarcar" : "Mudar dia, hora ou quem vai"}
          </Link>
          <details>
            <summary className="cursor-pointer py-3 underline underline-offset-4">
              Cancelar a visita
            </summary>
            <FormularioAcao
              acao={cancelarVisita}
              botao="Sim, cancelar a visita"
              variante="perigo"
              ocultos={{ visitaId: visita.id }}
            >
              <label className="flex min-h-[56px] items-center gap-3">
                <input type="checkbox" name="manterPedido" value="sim" className="size-6 accent-navy" />
                Marcar de novo depois (fica na lista de pedidos)
              </label>
            </FormularioAcao>
          </details>
        </Secao>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Confirmação do horário com quem vai ser visitado
// ---------------------------------------------------------------------------

function Confirmacao({ visita }: { visita: VisitaCompleta }) {
  const { pessoa } = visita;
  const texto = `Olá, ${primeiroNome(pessoa.nome)}! Aqui é da Aliança Cristã Curitiba. Podemos visitar você ${diaPorExtenso(visita.data)}, às ${horaCurta(visita.hora)}?`;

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

// ---------------------------------------------------------------------------
// Relato depois da visita
// ---------------------------------------------------------------------------

function FormularioRelato({ visitaId }: { visitaId: string }) {
  return (
    <Secao titulo="Depois da visita, conte como foi">
      <FormularioAcao acao={registrarRelato} botao="Salvar relato" ocultos={{ visitaId }}>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 font-medium">Como foi?</legend>
          {(Object.keys(RESULTADO_ROTULOS) as ResultadoRelato[]).map((resultado) => (
            <label
              key={resultado}
              className="flex min-h-[56px] items-center gap-3 rounded-xl border-2 border-navy/30 bg-white px-4 has-[:checked]:border-navy has-[:checked]:bg-gold-soft"
            >
              <input type="radio" name="resultado" value={resultado} className="size-6 accent-navy" />
              {RESULTADO_ROTULOS[resultado]}
            </label>
          ))}
        </fieldset>
        <Campo id="relato" rotulo="Quer anotar algo? (opcional)">
          <textarea id="relato" name="texto" maxLength={2000} className={classeTextarea} />
        </Campo>
        <Campo id="proximo" rotulo="Próximo passo (opcional)">
          <textarea id="proximo" name="proximoPasso" maxLength={500} className={classeTextarea} />
        </Campo>
      </FormularioAcao>
    </Secao>
  );
}
