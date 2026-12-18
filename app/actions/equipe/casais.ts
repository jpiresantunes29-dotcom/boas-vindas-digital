"use server";

import { revalidatePath } from "next/cache";
import type { Estado } from "@/app/actions/equipe/estado";
import { banco, dados, registrar } from "@/lib/equipe/banco";
import { casalDe, listarCasais } from "@/lib/equipe/casais";
import { ligarFichaPorCelular } from "@/lib/equipe/ligacaoBanco";
import { gerarSenha, protegerSenha } from "@/lib/equipe/senha";
import { exigirResponsavel } from "@/lib/equipe/sessao";
import { nomeDoCasal } from "@/lib/equipe/tipos";
import { celularDeAcesso, lerFormulario } from "@/lib/equipe/validacao";
import { listarEquipe } from "@/lib/equipe/visitas";

const atualizarTela = () => revalidatePath("/equipe", "layout");

type Pessoa = { nome: string; celular: string };

function lerPessoa(nome: string, celular: string, quem: string): Pessoa | string {
  const limpo = nome.trim().replace(/\s+/g, " ").slice(0, 120);
  const numero = celularDeAcesso.parse(celular);
  if (limpo.length < 2) return `Informe o nome ${quem}.`;
  if (numero.length < 10 || numero.length > 11) return `Informe o celular ${quem}, com DDD.`;
  return { nome: limpo, celular: numero };
}

/** Usa quem já está na equipe com este celular; senão, cria como visitador. */
async function pessoaDaEquipe(pessoa: Pessoa): Promise<string> {
  const existente = (await listarEquipe()).find((m) => m.celular === pessoa.celular);
  if (existente) {
    if (!existente.ativo) dados(await banco().from("equipe").update({ ativo: true }).eq("id", existente.id));
    await ligarFichaPorCelular(existente.id);
    return existente.id;
  }
  const criado = dados(
    await banco()
      .from("equipe")
      .insert({
        nome: pessoa.nome,
        celular: pessoa.celular,
        papel: "visitador",
        // Entra pelos links do WhatsApp; se quiser a área da equipe, o responsável cria a senha.
        senha_hash: await protegerSenha(gerarSenha()),
      })
      .select("id")
      .single()
  ) as { id: string };
  await ligarFichaPorCelular(criado.id);
  return criado.id;
}

export async function cadastrarCasal(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const campos = lerFormulario(formulario, ["eleNome", "eleCelular", "elaNome", "elaCelular"]);
  const ele = lerPessoa(campos.eleNome, campos.eleCelular, "dele");
  const ela = lerPessoa(campos.elaNome, campos.elaCelular, "dela");
  if (typeof ele === "string") return { erro: ele, campos: { eleNome: ele } };
  if (typeof ela === "string") return { erro: ela, campos: { elaNome: ela } };
  if (ele.celular === ela.celular) return { erro: "Ele e ela precisam ter celulares diferentes." };

  const [equipe, casais] = await Promise.all([listarEquipe(), listarCasais()]);
  for (const pessoa of [ele, ela]) {
    const membro = equipe.find((m) => m.celular === pessoa.celular);
    if (membro && casalDe(casais, membro.id)) return { erro: `${membro.nome} já está em um casal.` };
    if (membro?.criador) return { erro: "O criador do sistema não entra nos casais." };
  }

  const eleId = await pessoaDaEquipe(ele);
  const elaId = await pessoaDaEquipe(ela);
  const criado = dados(
    await banco().from("casais").insert({ ele_id: eleId, ela_id: elaId }).select("id").single()
  ) as { id: string };
  await registrar(usuario.id, "casal cadastrado", criado.id);
  atualizarTela();
  return { ok: "Casal cadastrado. A partir de agora os dois recebem os pedidos de visita." };
}

export async function alterarCasal(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const { casalId, operacao } = lerFormulario(formulario, ["casalId", "operacao"]);
  const casal = (await listarCasais()).find((c) => c.id === casalId);
  if (!casal) return { erro: "Casal não encontrado." };

  if (operacao === "pausar" || operacao === "reativar") {
    dados(await banco().from("casais").update({ ativo: operacao === "reativar" }).eq("id", casal.id));
    await registrar(usuario.id, `casal ${operacao === "pausar" ? "pausado" : "reativado"}`, casal.id);
    atualizarTela();
    return { ok: operacao === "pausar" ? "Casal pausado: não recebe pedidos novos." : "Casal ativo de novo." };
  }

  if (operacao === "desfazer") {
    const emAndamento = dados(
      await banco()
        .from("visitas")
        .select("id")
        .eq("casal_id", casal.id)
        .in("situacao", ["em_contato", "marcada", "confirmada", "remarcar"])
        .limit(1)
    ) as unknown[];
    if (emAndamento.length > 0) {
      return { erro: `${nomeDoCasal(casal)} tem visita em andamento. Passe a visita para outro casal antes.` };
    }
    dados(await banco().from("casais").delete().eq("id", casal.id));
    // Visitador só existe em casal: quem era só visitador perde o acesso.
    const equipe = await listarEquipe();
    for (const membro of [casal.ele, casal.ela]) {
      if (equipe.find((m) => m.id === membro.id)?.papel === "visitador") {
        dados(await banco().from("equipe").update({ ativo: false }).eq("id", membro.id));
        dados(await banco().from("sessoes").delete().eq("equipe_id", membro.id));
      }
    }
    await registrar(usuario.id, "casal desfeito", casal.id);
    atualizarTela();
    return { ok: "Casal desfeito." };
  }
  return { erro: "Opção desconhecida." };
}
