import type { Metadata } from "next";
import { enviarTeste, enviarTesteEmail, ligarEnvioAutomatico, salvarTextos } from "@/app/actions/equipe/aniversarios";
import { FormularioAcao } from "@/components/equipe/formularios";
import { Abas, Cartao, Secao, Titulo } from "@/components/equipe/layout";
import { Campo } from "@/components/ui/Campo";
import { classeInput, classeTextarea } from "@/components/ui/estilos";
import { lerConfiguracoes } from "@/lib/equipe/aniversarios";
import { exigirResponsavel } from "@/lib/equipe/sessao";
import { ABAS_MENSAGENS } from "@/lib/equipe/telas";

export const metadata: Metadata = { title: "Mensagens de aniversário" };

export const maxDuration = 60;

export default async function PaginaMensagensAniversario() {
  await exigirResponsavel();
  const { automatico, textos, email } = await lerConfiguracoes();

  return (
    <>
      <Titulo>Mensagens</Titulo>
      <Abas itens={ABAS_MENSAGENS} atual="/equipe/aniversarios/mensagens" />

      <Secao titulo="Envio automático">
        <Cartao>
          <p className="font-semibold">{automatico ? "Ligado" : "Desligado"}</p>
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
      </Secao>

      <Secao
        titulo="Texto das mensagens"
        descricao="Quem tem e-mail na ficha recebe também um cartão por e-mail. Onde estiver {nome} entra o primeiro nome da pessoa."
      >
        <FormularioAcao acao={salvarTextos} botao="Salvar textos" variante="secundario">
          <TextosDoGrupo
            grupo="Visitante"
            nomeWhatsApp="visitante"
            nomeAssunto="assuntoVisitante"
            nomeEmail="emailVisitante"
            whatsapp={textos.visitante}
            assunto={email.assunto_visitante}
            textoEmail={email.texto_visitante}
          />
          <TextosDoGrupo
            grupo="Membro"
            nomeWhatsApp="membro"
            nomeAssunto="assuntoMembro"
            nomeEmail="emailMembro"
            whatsapp={textos.membro}
            assunto={email.assunto_membro}
            textoEmail={email.texto_membro}
          />
        </FormularioAcao>
      </Secao>

      <Secao titulo="Conferir como chega" descricao="Manda o texto de membros para você.">
        <FormularioAcao acao={enviarTeste} botao="Enviar um teste para o meu celular" variante="secundario" />
        <FormularioAcao acao={enviarTesteEmail} botao="Enviar um teste para o meu e-mail" variante="secundario" />
      </Secao>
    </>
  );
}

function TextosDoGrupo(props: {
  grupo: string;
  nomeWhatsApp: string;
  nomeAssunto: string;
  nomeEmail: string;
  whatsapp: string;
  assunto: string;
  textoEmail: string;
}) {
  const plural = props.grupo === "Visitante" ? "visitantes" : "membros";
  return (
    <fieldset className="flex flex-col gap-4 rounded-md border-2 border-border bg-white p-4">
      <legend className="px-1 text-lg font-semibold">Para {plural}</legend>
      <Campo id={props.nomeWhatsApp} rotulo="Mensagem do WhatsApp">
        <textarea
          id={props.nomeWhatsApp}
          name={props.nomeWhatsApp}
          rows={6}
          maxLength={1000}
          defaultValue={props.whatsapp}
          className={classeTextarea}
        />
      </Campo>
      <Campo id={props.nomeAssunto} rotulo="Assunto do e-mail">
        <input
          id={props.nomeAssunto}
          name={props.nomeAssunto}
          maxLength={120}
          defaultValue={props.assunto}
          className={classeInput}
        />
      </Campo>
      <details open={Boolean(props.textoEmail)} className="rounded-md border-2 border-border px-4 py-1">
        <summary className="cursor-pointer py-3 font-semibold underline underline-offset-4">
          Escrever um texto diferente para o e-mail
        </summary>
        <Campo
          id={props.nomeEmail}
          rotulo="Texto do e-mail"
          dica="Deixe em branco para o e-mail usar a mesma mensagem do WhatsApp."
        >
          <textarea
            id={props.nomeEmail}
            name={props.nomeEmail}
            rows={6}
            maxLength={2000}
            defaultValue={props.textoEmail}
            className={classeTextarea}
          />
        </Campo>
      </details>
    </fieldset>
  );
}
