import Link from "next/link";
import { notFound } from "next/navigation";
import { Contatos, LinkMapa } from "@/components/equipe/contatos";
import { Cartao, CartaoVisita, Dado, Secao, Titulo, Vazio } from "@/components/equipe/layout";
import { classeBotao } from "@/components/ui/estilos";
import { hojeNaIgreja, idade } from "@/lib/equipe/datas";
import { impedimento } from "@/lib/equipe/mensagensAniversario";
import { obterPessoa } from "@/lib/equipe/pessoas";
import { exigirUsuario } from "@/lib/equipe/sessao";
import { enderecoDaPessoa, primeiroNome } from "@/lib/equipe/tipos";
import { listarRelatos, listarVisitas } from "@/lib/equipe/visitas";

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
  const motivo = impedimento(pessoa, hoje);
  const responsavel = usuario.papel === "responsavel";

  return (
    <>
      <Titulo voltar="/equipe/pessoas">{pessoa.nome}</Titulo>
      {aviso === "salva" && (
        <p role="status" className="rounded-xl border-2 border-navy bg-gold-soft px-4 py-3">
          Ficha salva.
        </p>
      )}

      <Cartao>
        <dl className="flex flex-col gap-3">
          <Dado rotulo="É">{pessoa.tipo === "membro" ? "Membro" : "Visitante"}</Dado>
          <Dado rotulo="Celular">{pessoa.celular || "Não informado"}</Dado>
          <Dado rotulo="Nascimento">
            {pessoa.data_nascimento &&
              `${dataCurta(pessoa.data_nascimento)} (${idade(pessoa.data_nascimento, hoje)} anos)`}
          </Dado>
          <Dado rotulo="Endereço">{endereco}</Dado>
          <Dado rotulo="Pedido de oração">{pessoa.pedido_oracao}</Dado>
          <Dado rotulo="Observações">{pessoa.observacoes}</Dado>
          <Dado rotulo="Mensagem de aniversário">{motivo ?? "Recebe"}</Dado>
        </dl>
        <Contatos celular={pessoa.celular} nome={primeiroNome(pessoa.nome)} />
        <LinkMapa endereco={endereco} />
      </Cartao>

      {responsavel && (
        <>
          <Link href={`/equipe/visitas/nova?pessoa=${pessoa.id}`} className={classeBotao()}>
            Marcar visita
          </Link>
          <Link href={`/equipe/pessoas/${pessoa.id}/editar`} className={classeBotao("secundario")}>
            Mudar ficha
          </Link>
        </>
      )}

      <Secao titulo="Visitas">
        {visitas.length === 0 && <Vazio>Nenhuma visita ainda.</Vazio>}
        {visitas.map((visita) => (
          <div key={visita.id} className="flex flex-col gap-2">
            <CartaoVisita visita={visita} hoje={hoje} />
            {relatos
              .filter((r) => r.visita_id === visita.id && (r.texto || r.proximo_passo))
              .map((r) => (
                <p key={r.id} className="whitespace-pre-line rounded-xl bg-cream-2 p-4 text-base">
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
