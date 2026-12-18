import type { Metadata } from "next";
import { ligarConvites, salvarConvite, testarConvite, testarConviteEmail } from "@/app/actions/equipe/convites";
import { FormularioAcao } from "@/components/equipe/formularios";
import { ImagemDoConvite } from "@/components/equipe/ImagemDoConvite";
import { Abas, Cartao, Secao, Titulo, Vazio } from "@/components/equipe/layout";
import { Campo } from "@/components/ui/Campo";
import { OpcaoToggle } from "@/components/ui/OpcaoToggle";
import { classeInput, classeTextarea } from "@/components/ui/estilos";
import { listarCultos, listarImagens, ultimosEnvios, type ResumoEnvio } from "@/lib/equipe/cultos";
import { diaAmigavel, hojeNaIgreja, horaCurta } from "@/lib/equipe/datas";
import { exigirResponsavel } from "@/lib/equipe/sessao";
import {
  ASSUNTO_CONVITE_PADRAO,
  DIAS_DA_SEMANA,
  HORA_DO_CONVITE,
  minutosDoDia,
  proximoDiaDoCulto,
  type Culto,
} from "@/lib/equipe/textosCultos";
import { ABAS_MENSAGENS } from "@/lib/equipe/telas";

export const metadata: Metadata = { title: "Convites de culto" };

export const maxDuration = 60;

export default async function PaginaConvites() {
  await exigirResponsavel();
  const hoje = hojeNaIgreja();
  const cultos = await listarCultos();

  return (
    <>
      <Titulo>Mensagens</Titulo>
      <Abas itens={ABAS_MENSAGENS} atual="/equipe/convites" />
      <p className="text-base">
        No dia de cada culto, os membros e os visitantes dos últimos 3 meses recebem o convite com a imagem de manhã
        (pelo WhatsApp e pelo e-mail) e um lembrete algumas horas antes (só pelo WhatsApp).
      </p>
      {cultos.length === 0 && <Vazio>Os cultos ainda não foram configurados.</Vazio>}
      {cultos.map((culto) => (
        <CartaoCulto key={culto.id} culto={culto} hoje={hoje} />
      ))}
    </>
  );
}

async function CartaoCulto({ culto, hoje }: { culto: Culto; hoje: string }) {
  const [imagens, envios] = await Promise.all([listarImagens(culto.id), ultimosEnvios(culto.id)]);
  const proximo = proximoDiaDoCulto(culto, hoje);
  const padrao = imagens.find((i) => i.para_dia === null) ?? null;
  const daSemana = imagens.find((i) => i.para_dia === proximo) ?? null;
  const url = (i: { id: string }) => ({ id: i.id, url: `/equipe/imagem-culto/${i.id}` });
  const lembrete = minutosDoDia(culto.horario) - culto.horas_antes * 60;
  const horaLembrete = `${String(Math.floor(lembrete / 60)).padStart(2, "0")}:${String(lembrete % 60).padStart(2, "0")}`;

  return (
    <Secao titulo={`${culto.nome}`} descricao={`Toda ${DIAS_DA_SEMANA[culto.dia_semana]}, às ${horaCurta(culto.horario)}`}>
      <Cartao>
        <p className="font-semibold">{culto.ativo ? "Envio ligado" : "Envio desligado"}</p>
        <p className="text-base">
          {culto.ativo
            ? `Convite a partir das ${HORA_DO_CONVITE}h e lembrete às ${horaCurta(horaLembrete)}. Próximo culto: ${diaAmigavel(proximo, hoje).toLowerCase()}.`
            : "Nenhum convite sai sozinho enquanto estiver desligado."}
        </p>
        <FormularioAcao
          key={culto.ativo ? "desligar" : "ligar"}
          acao={ligarConvites}
          botao={culto.ativo ? "Desligar os convites" : "Ligar os convites"}
          variante={culto.ativo ? "perigo" : "primario"}
          ocultos={{ cultoId: culto.id, ligar: culto.ativo ? "nao" : "sim" }}
        />
      </Cartao>

      <ImagemDoConvite
        cultoId={culto.id}
        para="dia"
        titulo={`Imagem deste culto (${diaAmigavel(proximo, hoje).toLowerCase()})`}
        explicacao="A arte nova da semana. Se ninguém anexar, vai a imagem padrão."
        imagem={daSemana && url(daSemana)}
      />
      <ImagemDoConvite
        cultoId={culto.id}
        para="padrao"
        titulo="Imagem padrão"
        explicacao="Usada sempre que não houver imagem da semana."
        imagem={padrao && url(padrao)}
      />

      <details className="rounded-md border-2 border-border bg-white px-4 py-2">
        <summary className="cursor-pointer py-3 font-semibold underline underline-offset-4">Texto e quem recebe</summary>
        <FormularioAcao acao={salvarConvite} botao="Salvar" variante="secundario" ocultos={{ cultoId: culto.id }}>
          <p className="text-base text-ink-muted">
            Onde estiver {"{nome}"} entra o primeiro nome da pessoa; {"{culto}"} e {"{horario}"} viram o nome e a hora do
            culto.
          </p>
          <Campo id={`convite-${culto.id}`} rotulo="Convite (de manhã, com a imagem)">
            <textarea id={`convite-${culto.id}`} name="convite" rows={5} maxLength={1000} defaultValue={culto.texto_convite} className={classeTextarea} />
          </Campo>
          <Campo id={`lembrete-${culto.id}`} rotulo="Lembrete (algumas horas antes)">
            <textarea id={`lembrete-${culto.id}`} name="lembrete" rows={4} maxLength={1000} defaultValue={culto.texto_lembrete} className={classeTextarea} />
          </Campo>
          <Campo id={`assunto-${culto.id}`} rotulo="Assunto do e-mail do convite">
            <input
              id={`assunto-${culto.id}`}
              name="assuntoEmail"
              maxLength={120}
              defaultValue={culto.assunto_email || ASSUNTO_CONVITE_PADRAO}
              className={classeInput}
            />
          </Campo>
          <details open={Boolean(culto.texto_email)} className="rounded-md border-2 border-border px-4 py-1">
            <summary className="cursor-pointer py-3 font-semibold underline underline-offset-4">
              Escrever um texto diferente para o e-mail
            </summary>
            <Campo
              id={`email-${culto.id}`}
              rotulo="Texto do e-mail do convite"
              dica="Deixe em branco para o e-mail usar o mesmo convite do WhatsApp. O lembrete vai só pelo WhatsApp."
            >
              <textarea
                id={`email-${culto.id}`}
                name="textoEmail"
                rows={5}
                maxLength={2000}
                defaultValue={culto.texto_email ?? ""}
                className={classeTextarea}
              />
            </Campo>
          </details>
          <Campo id={`horas-${culto.id}`} rotulo="Lembrete quantas horas antes?">
            <select id={`horas-${culto.id}`} name="horasAntes" defaultValue={String(culto.horas_antes)} className={classeInput}>
              {[1, 2, 3, 4, 5, 6].map((h) => (
                <option key={h} value={h}>
                  {h} {h === 1 ? "hora" : "horas"} antes
                </option>
              ))}
            </select>
          </Campo>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 font-medium">Quem recebe</legend>
            <Marcar nome="paraMembros" marcado={culto.para_membros}>
              Membros
            </Marcar>
            <Marcar nome="paraVisitantes" marcado={culto.para_visitantes}>
              Visitantes dos últimos 3 meses
            </Marcar>
          </fieldset>
        </FormularioAcao>
      </details>

      <FormularioAcao
        acao={testarConvite}
        botao="Enviar um teste para o meu celular"
        variante="secundario"
        ocultos={{ cultoId: culto.id }}
      />
      <FormularioAcao
        acao={testarConviteEmail}
        botao="Enviar um teste para o meu e-mail"
        variante="secundario"
        ocultos={{ cultoId: culto.id }}
      />

      {envios.length > 0 && <UltimosEnvios envios={envios} hoje={hoje} />}
    </Secao>
  );
}

function UltimosEnvios({ envios, hoje }: { envios: ResumoEnvio[]; hoje: string }) {
  return (
    <ul className="flex flex-col gap-1 text-base text-ink-muted">
      {envios.map((e) => (
        <li key={e.id}>
          {diaAmigavel(e.dia, hoje)} · {e.momento === "convite" ? "convite" : "lembrete"}: {e.enviadas} enviada(s)
          {e.esperando > 0 && `, ${e.esperando} saindo`}
          {e.falharam.length > 0 && (
            <span className="text-error"> · não chegou para {e.falharam.join(", ")}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

function Marcar({ nome, marcado, children }: { nome: string; marcado: boolean; children: React.ReactNode }) {
  return (
    <OpcaoToggle rotulo={children} name={nome} value="sim" defaultChecked={marcado} />
  );
}
