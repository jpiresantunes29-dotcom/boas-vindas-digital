import { Contatos, LinkMapa } from "@/components/equipe/contatos";
import { Cartao, Dado, Situacao } from "@/components/equipe/layout";
import { idade } from "@/lib/equipe/datas";
import { quandoFalado } from "@/lib/equipe/textosPedidos";
import { nomeDoCasal, primeiroNome, type VisitaCompleta } from "@/lib/equipe/tipos";
import { formatarCelular } from "@/lib/notificacao/fichaVisitante";

/** Tudo o que o casal precisa saber da visita: quem é, onde, quando e quem vai. */
export function FichaDaVisita({
  visita,
  hoje,
  mostrarCasal = true,
}: {
  visita: VisitaCompleta;
  hoje: string;
  mostrarCasal?: boolean;
}) {
  const { pessoa } = visita;
  return (
    <Cartao>
      <Situacao situacao={visita.situacao} />
      <p className="text-2xl font-semibold first-letter:uppercase">
        {visita.data && visita.hora ? quandoFalado(visita.data, visita.hora) : "Dia ainda não marcado"}
      </p>
      <dl className="flex flex-col gap-3 lg:grid lg:grid-cols-3 lg:gap-x-8">
        <Dado rotulo="Quem vai receber a visita">
          {pessoa.nome} · {pessoa.tipo === "membro" ? "Membro" : "Visitante"}
        </Dado>
        <Dado rotulo="Celular">{pessoa.celular && formatarCelular(pessoa.celular)}</Dado>
        <Dado rotulo="Idade">{pessoa.data_nascimento && `${idade(pessoa.data_nascimento, hoje)} anos`}</Dado>
        <Dado rotulo="Endereço">{visita.endereco}</Dado>
        <Dado rotulo="Pedido de oração">{pessoa.pedido_oracao}</Dado>
        <Dado rotulo="Recado">{visita.observacao}</Dado>
        {mostrarCasal && <Dado rotulo="Casal que vai">{visita.casal && nomeDoCasal(visita.casal)}</Dado>}
      </dl>
      <LinkMapa endereco={visita.endereco} />
      <Contatos celular={pessoa.celular} nome={primeiroNome(pessoa.nome)} />
    </Cartao>
  );
}
