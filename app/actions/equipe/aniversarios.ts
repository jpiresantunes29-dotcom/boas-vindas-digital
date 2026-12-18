"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import type { Estado } from "@/app/actions/equipe/estado";
import {
  enviarParabens,
  gravarConfiguracoes,
  lerConfiguracoes,
  marcarComoEnviada,
} from "@/lib/equipe/aniversarios";
import { banco, dados, registrar } from "@/lib/equipe/banco";
import { hojeNaIgreja } from "@/lib/equipe/datas";
import { impedimento, montarParabens } from "@/lib/equipe/mensagensAniversario";
import { obterPessoa } from "@/lib/equipe/pessoas";
import { exigirResponsavel } from "@/lib/equipe/sessao";
import { lerFormulario } from "@/lib/equipe/validacao";
import { podeTestarMensagens } from "@/lib/equipe/tipos";
import { enviarOuGuardar } from "@/lib/notificacao/filaWhatsApp";
import { montarMensagensDeTeste } from "@/lib/equipe/mensagensDeTeste";

const atualizarTela = () => revalidatePath("/equipe", "layout");
const anoAtual = () => Number(hojeNaIgreja().slice(0, 4));
const SEM_ENVIO = "O WhatsApp recusou a mensagem. Confira o número ou envie pelo seu celular.";
const NA_FILA =
  "O WhatsApp estava desligado e já está ligando. A mensagem sai sozinha em alguns minutos, não precisa tentar de novo.";

export async function ligarEnvioAutomatico(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const ligar = formulario.get("ligar") === "sim";
  await gravarConfiguracoes({ envio_automatico: ligar ? "ligado" : "desligado" });
  await registrar(usuario.id, ligar ? "envio automático ligado" : "envio automático desligado");
  atualizarTela();
  return { ok: ligar ? "Envio automático ligado." : "Envio automático desligado." };
}

export async function salvarTextos(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const { visitante, membro } = lerFormulario(formulario, ["visitante", "membro"]);
  for (const texto of [visitante, membro]) {
    if (texto.trim().length < 10 || texto.length > 1000) {
      return { erro: "Cada texto precisa ter entre 10 e 1000 letras." };
    }
  }
  await gravarConfiguracoes({
    texto_visitante: visitante.trim().replaceAll("\r\n", "\n"),
    texto_membro: membro.trim().replaceAll("\r\n", "\n"),
  });
  await registrar(usuario.id, "textos de aniversário alterados");
  atualizarTela();
  return { ok: "Textos salvos." };
}

/** Manda o texto de membro para o próprio responsável conferir como chega. */
export async function enviarTeste(): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const { textos } = await lerConfiguracoes();
  const resultado = await enviarOuGuardar(
    usuario.celular,
    montarParabens(textos, { nome: usuario.nome, tipo: "membro" }),
    undefined,
    { tentarAgora: true }
  );
  if (resultado === "falhou") return { erro: SEM_ENVIO };
  return { ok: resultado === "enviada" ? "Teste enviado. Confira o seu WhatsApp." : NA_FILA };
}

export async function enviarAgora(_anterior: Estado, formulario: FormData): Promise<Estado> {
  await exigirResponsavel();
  const hoje = hojeNaIgreja();
  const pessoa = await obterPessoa(String(formulario.get("pessoaId") ?? ""));
  if (!pessoa || impedimento(pessoa, hoje)) return { erro: "Esta pessoa não pode receber a mensagem." };

  const { textos } = await lerConfiguracoes();
  const situacao = await enviarParabens(pessoa, textos, anoAtual(), true, true);
  atualizarTela();
  if (situacao === "falhou") return { erro: SEM_ENVIO };
  if (situacao === "na_fila") return { ok: NA_FILA };
  return { ok: situacao === "enviada" ? "Mensagem enviada." : "Essa mensagem já tinha sido enviada." };
}

export async function confirmarEnvioManual(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const pessoa = await obterPessoa(String(formulario.get("pessoaId") ?? ""));
  if (!pessoa) return { erro: "Ficha não encontrada." };
  await marcarComoEnviada(pessoa.id, anoAtual());
  await registrar(usuario.id, "parabéns enviados à mão", pessoa.id);
  atualizarTela();
  return { ok: "Anotado como enviada." };
}

export async function pararMensagens(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const pessoa = await obterPessoa(String(formulario.get("pessoaId") ?? ""));
  if (!pessoa) return { erro: "Ficha não encontrada." };
  dados(
    await banco()
      .from("pessoas")
      .update({ parou_mensagens_em: new Date().toISOString(), receber_mensagens: false })
      .eq("id", pessoa.id)
  );
  await registrar(usuario.id, "parar mensagens", pessoa.id);
  atualizarTela();
  return { ok: `${pessoa.nome} não vai mais receber mensagens.` };
}

/** Criador do sistema e pastor sênior: um exemplo de cada mensagem automática no próprio celular. */
export async function testarTodasAsMensagens(): Promise<Estado> {
  const usuario = await exigirResponsavel();
  if (!podeTestarMensagens(usuario)) {
    return { erro: "Só o criador do sistema e o pastor sênior podem fazer este teste." };
  }
  const mensagens = await montarMensagensDeTeste(usuario);

  after(async () => {
    for (const [i, { titulo, texto }] of mensagens.entries()) {
      await enviarOuGuardar(
        usuario.celular,
        `🧪 *TESTE ${i + 1}/${mensagens.length} — ${titulo}*\n\n${texto}`,
        undefined,
        { tentarAgora: true }
      );
      await new Promise((ok) => setTimeout(ok, 4_000));
    }
  });
  return { ok: `Enviando ${mensagens.length} mensagens de teste para o seu WhatsApp, uma a cada poucos segundos.` };
}
