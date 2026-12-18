"use server";

import { revalidatePath } from "next/cache";
import type { Estado } from "@/app/actions/equipe/estado";
import { banco, dados, idValido, registrar } from "@/lib/equipe/banco";
import {
  apagarImagemCulto,
  enviarTesteDoCulto,
  enviarTesteDoCultoPorEmail,
  guardarImagemCulto,
  obterCulto,
} from "@/lib/equipe/cultos";
import { emailsDaEquipe } from "@/lib/equipe/emailsEquipe";
import { hojeNaIgreja } from "@/lib/equipe/datas";
import { exigirResponsavel } from "@/lib/equipe/sessao";
import { proximoDiaDoCulto } from "@/lib/equipe/textosCultos";
import { lerFormulario } from "@/lib/equipe/validacao";

const atualizarTela = () => revalidatePath("/equipe/convites");

/** O celular já reduz a imagem; isto barra arquivos fora do esperado. */
const TAMANHO_MAXIMO = 900 * 1024;

async function cultoDoFormulario(formulario: FormData) {
  return obterCulto(String(formulario.get("cultoId") ?? ""));
}

export async function ligarConvites(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const culto = await cultoDoFormulario(formulario);
  if (!culto) return { erro: "Culto não encontrado." };
  const ligar = formulario.get("ligar") === "sim";
  dados(await banco().from("cultos").update({ ativo: ligar }).eq("id", culto.id));
  await registrar(usuario.id, `convites do ${culto.nome} ${ligar ? "ligados" : "desligados"}`);
  atualizarTela();
  return { ok: ligar ? "Convites ligados." : "Convites desligados." };
}

export async function salvarConvite(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const culto = await cultoDoFormulario(formulario);
  if (!culto) return { erro: "Culto não encontrado." };
  const { convite, lembrete, horasAntes, assuntoEmail, textoEmail } = lerFormulario(formulario, [
    "convite",
    "lembrete",
    "horasAntes",
    "assuntoEmail",
    "textoEmail",
  ]);
  for (const texto of [convite, lembrete]) {
    if (texto.trim().length < 10 || texto.length > 1000) return { erro: "Cada texto precisa ter entre 10 e 1000 letras." };
  }
  if (assuntoEmail.trim().length < 3 || assuntoEmail.length > 120) {
    return { erro: "O assunto do e-mail precisa ter entre 3 e 120 letras." };
  }
  if (textoEmail.trim() && (textoEmail.trim().length < 10 || textoEmail.length > 2000)) {
    return { erro: "O texto do e-mail precisa ter entre 10 e 2000 letras (ou ficar em branco)." };
  }
  const horas = Number(horasAntes);
  if (!Number.isInteger(horas) || horas < 1 || horas > 8) return { erro: "Escolha quantas horas antes vai o lembrete." };
  const paraMembros = formulario.get("paraMembros") === "sim";
  const paraVisitantes = formulario.get("paraVisitantes") === "sim";
  if (!paraMembros && !paraVisitantes) return { erro: "Escolha pelo menos um grupo para receber." };

  const mudancas = {
    texto_convite: convite.trim().replaceAll("\r\n", "\n"),
    texto_lembrete: lembrete.trim().replaceAll("\r\n", "\n"),
    horas_antes: horas,
    para_membros: paraMembros,
    para_visitantes: paraVisitantes,
  };
  const email = {
    assunto_email: assuntoEmail.trim(),
    texto_email: textoEmail.trim() ? textoEmail.trim().replaceAll("\r\n", "\n") : null,
  };
  const { error } = await banco().from("cultos").update({ ...mudancas, ...email }).eq("id", culto.id);
  if (error) {
    // Banco sem a migração 0015: salva o resto, e o e-mail segue com o texto do WhatsApp.
    if (error.code !== "PGRST204") throw new Error(`Banco de dados: ${error.message}`);
    dados(await banco().from("cultos").update(mudancas).eq("id", culto.id));
    await registrar(usuario.id, `convite do ${culto.nome} alterado`);
    atualizarTela();
    return { ok: "Convite salvo. O texto próprio do e-mail ainda não pode ser guardado (falta a migração 0015 no banco)." };
  }
  await registrar(usuario.id, `convite do ${culto.nome} alterado`);
  atualizarTela();
  return { ok: "Convite salvo." };
}

/** Guarda a imagem padrão do culto ou a imagem do próximo culto. Sem imagem no formulário, apaga. */
export async function guardarImagemDoConvite(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const culto = await cultoDoFormulario(formulario);
  if (!culto) return { erro: "Culto não encontrado." };
  const paraDia = formulario.get("para") === "dia" ? proximoDiaDoCulto(culto, hojeNaIgreja()) : null;

  const arquivo = formulario.get("imagem");
  if (!(arquivo instanceof File) || arquivo.size === 0) {
    const imagemId = String(formulario.get("imagemId") ?? "");
    if (idValido(imagemId)) await apagarImagemCulto(imagemId);
    atualizarTela();
    return { ok: "Imagem tirada." };
  }
  if (arquivo.size > TAMANHO_MAXIMO) return { erro: "A imagem ficou grande demais. Tente outra." };
  const bytes = Buffer.from(await arquivo.arrayBuffer());
  if (!(bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)) {
    return { erro: "Não deu para ler esta imagem. Tente outra." };
  }

  await guardarImagemCulto(culto.id, paraDia, bytes.toString("base64"));
  await registrar(usuario.id, `imagem do ${culto.nome} ${paraDia ? "da semana" : "padrão"} trocada`);
  atualizarTela();
  return { ok: "Imagem guardada." };
}

export async function testarConvite(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const culto = await cultoDoFormulario(formulario);
  if (!culto) return { erro: "Culto não encontrado." };
  const resultado = await enviarTesteDoCulto(culto, usuario.celular, usuario.nome);
  if (!resultado.sucesso) {
    return {
      erro: resultado.temporario
        ? "O WhatsApp está ligando. Espere um minuto e tente de novo."
        : "O WhatsApp recusou a mensagem. Confira o seu número.",
    };
  }
  return { ok: "Convite e lembrete enviados para o seu WhatsApp." };
}

export async function testarConviteEmail(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const culto = await cultoDoFormulario(formulario);
  if (!culto) return { erro: "Culto não encontrado." };
  const para = (await emailsDaEquipe([usuario.id])).get(usuario.id);
  if (!para) return { erro: "Você ainda não tem e-mail na sua ficha. Coloque o seu e-mail em Meu perfil e tente de novo." };
  const saiu = await enviarTesteDoCultoPorEmail(culto, para, usuario.nome);
  return saiu ? { ok: `Convite enviado para ${para}.` } : { erro: "O e-mail não saiu. Tente de novo em instantes." };
}
