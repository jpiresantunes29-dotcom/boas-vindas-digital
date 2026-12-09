import {
  confirmarEnvioManual,
  enviarAgora,
  enviarTeste,
  ligarEnvioAutomatico,
  pararMensagens,
  salvarTextos,
} from "@/app/actions/equipe/aniversarios";
import { Contatos } from "@/components/equipe/contatos";
import { FormularioAcao } from "@/components/equipe/formularios";
import { Cartao, Secao, Titulo, Vazio } from "@/components/equipe/layout";
import { Campo } from "@/components/ui/Campo";
import { classeBotao, classeTextarea } from "@/components/ui/estilos";
import { linkWhatsApp } from "@/lib/config/igreja";
import {
  lerConfiguracoes,
  listarAniversariantes,
  mensagensDoAno,
  type Aniversariante,
  type SituacaoMensagem,
} from "@/lib/equipe/aniversarios";
import { diaAmigavel, hojeNaIgreja, somarDias } from "@/lib/equipe/datas";
import { impedimento, montarParabens, type Textos } from "@/lib/equipe/mensagensAniversario";
import { exigirResponsavel } from "@/lib/equipe/sessao";
import { primeiroNome } from "@/lib/equipe/tipos";

export const maxDuration = 60;

export default async function PaginaAniversarios() {
  await exigirResponsavel();
  const hoje = hojeNaIgreja();
  const [{ automatico, textos }, lista] = await Promise.all([
    lerConfiguracoes(),
    listarAniversariantes(hoje, somarDias(hoje, 6)),
  ]);

  // A semana pode atravessar o ano: busca os envios de cada ano que aparece.
  const anos = [...new Set(lista.map((a) => Number(a.dia.slice(0, 4))))];
  const porAno = new Map(
    await Promise.all(
      anos.map(
        async (ano) =>
          [
            ano,
            await mensagensDoAno(
              ano,
              lista.map((a) => a.pessoa.id)
            ),
          ] as const
      )
    )
  );
  const cartao = (a: Aniversariante) => (
    <CartaoAniversariante
      key={a.pessoa.id}
      aniversariante={a}
      mensagem={porAno.get(Number(a.dia.slice(0, 4)))?.get(a.pessoa.id)}
      hoje={hoje}
      automatico={automatico}
      textos={textos}
    />
  );
  const deHoje = lista.filter((a) => a.dia === hoje);
  const daSemana = lista.filter((a) => a.dia !== hoje);

  return (
    <>
      <Titulo>Aniversários</Titulo>

      <Cartao>
        <p className="font-semibold">
          Envio automático: {automatico ? "ligado" : "desligado"}
        </p>
        <p className="text-base">
          {automatico
            ? "Todo dia, por volta das 9h, o sistema manda os parabéns pelo WhatsApp."
            : "Nenhuma mensagem sai sozinha enquanto estiver desligado."}
        </p>
        <FormularioAcao
          key={automatico ? "desligar" : "ligar"}
          acao={ligarEnvioAutomatico}
          botao={automatico ? "Desligar envio automático" : "Ligar envio automático"}
          variante={automatico ? "perigo" : "primario"}
          ocultos={{ ligar: automatico ? "nao" : "sim" }}
        />
      </Cartao>

      <Secao titulo="Hoje">
        {deHoje.length ? deHoje.map(cartao) : <Vazio>Ninguém faz aniversário hoje.</Vazio>}
      </Secao>

      <Secao titulo="Próximos 6 dias">
        {daSemana.length ? daSemana.map(cartao) : <Vazio>Ninguém nos próximos dias.</Vazio>}
      </Secao>

      <Secao titulo="Texto das mensagens">
        <FormularioAcao acao={salvarTextos} botao="Salvar textos" variante="secundario">
          <p className="text-base">
            Onde estiver {"{nome}"} entra o primeiro nome da pessoa.
          </p>
          <Campo id="visitante" rotulo="Para visitantes">
            <textarea
              id="visitante"
              name="visitante"
              rows={6}
              maxLength={1000}
              defaultValue={textos.visitante}
              className={classeTextarea}
            />
          </Campo>
          <Campo id="membro" rotulo="Para membros">
            <textarea
              id="membro"
              name="membro"
              rows={6}
              maxLength={1000}
              defaultValue={textos.membro}
              className={classeTextarea}
            />
          </Campo>
        </FormularioAcao>
        <FormularioAcao acao={enviarTeste} botao="Enviar um teste para o meu celular" variante="secundario" />
      </Secao>
    </>
  );
}

// ---------------------------------------------------------------------------
// Um aniversariante: situação do envio e o que dá para fazer
// ---------------------------------------------------------------------------

function CartaoAniversariante({
  aniversariante: { pessoa, dia },
  mensagem,
  hoje,
  automatico,
  textos,
}: {
  aniversariante: Aniversariante;
  mensagem?: SituacaoMensagem;
  hoje: string;
  automatico: boolean;
  textos: Textos;
}) {
  const motivo = impedimento(pessoa, hoje);
  const enviada = mensagem?.situacao === "enviada";
  const falhou = mensagem?.situacao === "falhou";
  // Envio que começou e não terminou: não dá para saber se chegou.
  const interrompida = mensagem?.situacao === "enviando";
  const naFila = mensagem?.situacao === "na_fila";
  const podeEnviar = dia === hoje && !motivo && !enviada && !naFila;

  let situacao: string;
  if (enviada) situacao = "✓ Mensagem enviada";
  else if (naFila) situacao = "O WhatsApp estava desligado. A mensagem sai sozinha em alguns minutos.";
  else if (interrompida) situacao = "Confira no WhatsApp se chegou antes de enviar de novo.";
  else if (falhou) situacao = "A mensagem não saiu. Tente de novo ou ligue.";
  else if (motivo) situacao = `Não recebe mensagem: ${motivo.toLowerCase()}`;
  else if (dia === hoje) situacao = "Ainda não enviada";
  else situacao = automatico ? "Será enviada no dia" : "Envio automático desligado";

  return (
    <Cartao>
      <p>
        <strong>{pessoa.nome}</strong> · {pessoa.tipo === "membro" ? "Membro" : "Visitante"}
        <br />
        {diaAmigavel(dia, hoje)}
      </p>
      <p className={falhou ? "font-semibold text-error" : "text-base"}>{situacao}</p>

      {podeEnviar && (
        <>
          {!interrompida && (
            <FormularioAcao
              acao={enviarAgora}
              botao={falhou ? "Tentar de novo" : "Enviar agora"}
              ocultos={{ pessoaId: pessoa.id }}
            />
          )}
          <a
            href={`${linkWhatsApp(`55${pessoa.celular}`)}?text=${encodeURIComponent(montarParabens(textos, pessoa))}`}
            target="_blank"
            rel="noopener noreferrer"
            className={classeBotao("secundario")}
          >
            Enviar pelo meu WhatsApp
          </a>
          <FormularioAcao
            acao={confirmarEnvioManual}
            botao="Já enviei pelo meu celular"
            variante="secundario"
            ocultos={{ pessoaId: pessoa.id }}
          />
        </>
      )}

      {dia === hoje && !enviada && (motivo || falhou) && (
        <Contatos celular={pessoa.celular} nome={primeiroNome(pessoa.nome)} />
      )}

      {!motivo && (
        <details>
          <summary className="cursor-pointer py-3 underline underline-offset-4">
            Pediu para não receber?
          </summary>
          <FormularioAcao
            acao={pararMensagens}
            botao={`Parar de enviar para ${primeiroNome(pessoa.nome)}`}
            variante="perigo"
            ocultos={{ pessoaId: pessoa.id }}
          />
        </details>
      )}
    </Cartao>
  );
}
