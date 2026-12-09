import type { Metadata } from "next";
import { enviarTeste, ligarEnvioAutomatico, salvarTextos } from "@/app/actions/equipe/aniversarios";
import { FormularioAcao } from "@/components/equipe/formularios";
import { Abas, Cartao, Secao, Titulo } from "@/components/equipe/layout";
import { Campo } from "@/components/ui/Campo";
import { classeTextarea } from "@/components/ui/estilos";
import { lerConfiguracoes } from "@/lib/equipe/aniversarios";
import { exigirResponsavel } from "@/lib/equipe/sessao";
import { ABAS_ANIVERSARIOS } from "@/lib/equipe/telas";

export const metadata: Metadata = { title: "Mensagens de aniversário" };

export const maxDuration = 60;

export default async function PaginaMensagensAniversario() {
  await exigirResponsavel();
  const { automatico, textos } = await lerConfiguracoes();

  return (
    <>
      <Titulo>Aniversários</Titulo>
      <Abas itens={ABAS_ANIVERSARIOS} atual="/equipe/aniversarios/mensagens" />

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

      <Secao titulo="Texto das mensagens" descricao="Onde estiver {nome} entra o primeiro nome da pessoa.">
        <FormularioAcao acao={salvarTextos} botao="Salvar textos" variante="secundario">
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
      </Secao>

      <Secao titulo="Conferir como chega" descricao="Manda o texto de membros para o seu WhatsApp.">
        <FormularioAcao acao={enviarTeste} botao="Enviar um teste para o meu celular" variante="secundario" />
      </Secao>
    </>
  );
}
