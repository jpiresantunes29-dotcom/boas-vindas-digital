import type { Metadata } from "next";
import { alterarCasal, cadastrarCasal } from "@/app/actions/equipe/casais";
import { Iniciais } from "@/components/equipe/fichas";
import { FormularioAcao } from "@/components/equipe/formularios";
import { Abas, Secao, Titulo, Vazio } from "@/components/equipe/layout";
import { ABAS_VISITAS } from "@/lib/equipe/telas";
import { Campo } from "@/components/ui/Campo";
import { classeInput } from "@/components/ui/estilos";
import { banco, dados } from "@/lib/equipe/banco";
import { listarCasais } from "@/lib/equipe/casais";
import { enderecoDaFoto } from "@/lib/equipe/fotos";
import { exigirResponsavel } from "@/lib/equipe/sessao";
import { nomeDoCasal, type Casal, type MembroDoCasal } from "@/lib/equipe/tipos";
import { formatarCelular } from "@/lib/notificacao/fichaVisitante";

export const metadata: Metadata = { title: "Casais visitadores" };

export default async function PaginaCasais() {
  await exigirResponsavel();
  const [casais, visitas] = await Promise.all([
    listarCasais(),
    banco().from("visitas").select("casal_id, situacao").not("casal_id", "is", null),
  ]);
  const linhas = dados(visitas) as { casal_id: string; situacao: string }[];
  const contar = (casalId: string, situacoes: string[]) =>
    linhas.filter((v) => v.casal_id === casalId && situacoes.includes(v.situacao)).length;

  return (
    <>
      <Titulo>Visitas</Titulo>
      <Abas itens={ABAS_VISITAS} atual="/equipe/casais" />
      <p className="text-center text-base text-ink-muted">
        As visitas são feitas em casal. Cada pedido novo vai para os dois de cada casal ativo, e o primeiro casal que
        aceitar fica com a visita.
      </p>

      <Secao titulo={`Casais (${casais.length})`}>
        {casais.length === 0 && <Vazio>Nenhum casal cadastrado ainda. Cadastre o primeiro aqui embaixo.</Vazio>}
        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 xl:grid-cols-3">
          {casais.map((casal) => (
            <CartaoCasal
              key={casal.id}
              casal={casal}
              feitas={contar(casal.id, ["realizada"])}
              andamento={contar(casal.id, ["em_contato", "marcada", "confirmada", "remarcar"])}
            />
          ))}
        </div>
      </Secao>

      <Secao titulo="Cadastrar um casal" descricao="Se a pessoa já está na equipe, use o mesmo celular.">
        <FormularioAcao acao={cadastrarCasal} botao="Cadastrar casal">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-4">
            <BlocoPessoa quem="ele" titulo="Ele" />
            <BlocoPessoa quem="ela" titulo="Ela" />
          </div>
        </FormularioAcao>
      </Secao>
    </>
  );
}

// ---------------------------------------------------------------------------
// Cartão do casal: os dois lado a lado
// ---------------------------------------------------------------------------

function CartaoCasal({ casal, feitas, andamento }: { casal: Casal; feitas: number; andamento: number }) {
  const operacao = (valor: string, botao: string, perigo = false) => (
    <FormularioAcao
      key={valor}
      acao={alterarCasal}
      botao={botao}
      variante={perigo ? "perigo" : "secundario"}
      ocultos={{ casalId: casal.id, operacao: valor }}
    />
  );

  return (
    <article
      className={`flex flex-col gap-4 rounded-lg border-2 bg-white p-5 ${casal.ativo ? "border-ink" : "border-border"}`}
    >
      <div className="flex items-center gap-4">
        <div className="flex shrink-0 items-center">
          <Foto membro={casal.ele} />
          <span className="-mx-2 z-10 flex size-8 items-center justify-center rounded-full bg-accent-soft text-base font-bold text-ink ring-2 ring-white">
            &amp;
          </span>
          <Foto membro={casal.ela} />
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="text-xl font-semibold break-words text-ink">{nomeDoCasal(casal)}</h3>
          <span
            className={`self-start rounded-full px-3 py-0.5 text-sm font-semibold ${
              casal.ativo ? "bg-ink text-white" : "bg-white text-ink-muted ring-2 ring-border"
            }`}
          >
            {casal.ativo ? "Ativo" : "Pausado"}
          </span>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 text-base">
        {[casal.ele, casal.ela].map((m, i) => (
          <div key={m.id} className="rounded-md bg-accent-soft p-3">
            <dt className="text-sm font-semibold tracking-wide text-ink-muted uppercase">{i === 0 ? "Ele" : "Ela"}</dt>
            <dd className="font-semibold break-words">{m.nome}</dd>
            <dd>{formatarCelular(m.celular)}</dd>
          </div>
        ))}
      </dl>

      <p className="text-base">
        <strong>{feitas}</strong> visita(s) feita(s)
        {andamento > 0 && (
          <>
            {" · "}
            <strong>{andamento}</strong> em andamento
          </>
        )}
      </p>

      <details>
        <summary className="cursor-pointer py-2 underline underline-offset-4">Mudar</summary>
        <div className="flex flex-col gap-3 pt-2">
          {casal.ativo
            ? operacao("pausar", "Pausar (não recebe pedidos novos)")
            : operacao("reativar", "Ativar de novo")}
          {operacao("desfazer", "Desfazer o casal", true)}
        </div>
      </details>
    </article>
  );
}

function Foto({ membro }: { membro: MembroDoCasal }) {
  return (
    <span className="rounded-full ring-4 ring-white">
      <Iniciais pessoa={{ nome: membro.nome, tipo: "membro" }} foto={enderecoDaFoto(membro, "equipe")} />
    </span>
  );
}

function BlocoPessoa({ quem, titulo }: { quem: "ele" | "ela"; titulo: string }) {
  return (
    <fieldset className="flex flex-col gap-3 rounded-md border-2 border-border bg-white p-4">
      <legend className="px-2 text-xl font-semibold">{titulo}</legend>
      <Campo id={`${quem}Nome`} rotulo="Nome">
        <input id={`${quem}Nome`} name={`${quem}Nome`} autoComplete="off" className={classeInput} />
      </Campo>
      <Campo id={`${quem}Celular`} rotulo="Celular com DDD">
        <input id={`${quem}Celular`} name={`${quem}Celular`} type="tel" inputMode="tel" className={classeInput} />
      </Campo>
    </fieldset>
  );
}
