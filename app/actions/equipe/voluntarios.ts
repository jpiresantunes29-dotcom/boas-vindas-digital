"use server";

import { revalidatePath } from "next/cache";
import type { Estado } from "@/app/actions/equipe/estado";
import { banco, dados, registrar } from "@/lib/equipe/banco";
import { gerarSenha, protegerSenha } from "@/lib/equipe/senha";
import { exigirResponsavel } from "@/lib/equipe/sessao";
import { celularDeAcesso, lerFormulario } from "@/lib/equipe/validacao";
import { protegido } from "@/lib/equipe/tipos";
import { casalDe, listarCasais } from "@/lib/equipe/casais";
import { listarEquipe } from "@/lib/equipe/visitas";
import { ligarFichaPorCelular } from "@/lib/equipe/ligacaoBanco";
import { obterPessoa } from "@/lib/equipe/pessoas";

const atualizarTela = () => revalidatePath("/equipe", "layout");

export async function adicionarVoluntario(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const campos = lerFormulario(formulario, ["nome", "celular", "papel", "pessoaId"]);
  // Vindo da ficha: nome e celular são os da ficha, sem digitar de novo.
  const ficha = campos.pessoaId ? await obterPessoa(campos.pessoaId) : null;
  if (campos.pessoaId && !ficha) return { erro: "Ficha não encontrada." };
  const nome = (ficha?.nome ?? campos.nome).trim().replace(/\s+/g, " ").slice(0, 120);
  const celular = celularDeAcesso.parse(ficha?.celular ?? campos.celular);
  if (nome.length < 2) return { erro: "Informe o nome." };
  if (celular.length < 10 || celular.length > 11) {
    return { erro: ficha ? "A ficha está sem celular. Edite a ficha e coloque o celular com DDD." : "Informe o celular com DDD." };
  }
  const equipe = await listarEquipe();
  if (equipe.some((m) => m.celular === celular)) return { erro: "Este celular já está na equipe." };
  if (ficha && equipe.some((m) => m.pessoa_id === ficha.id)) return { erro: `${ficha.nome} já está na equipe.` };

  const senha = gerarSenha();
  const criado = dados(
    await banco()
      .from("equipe")
      .insert({
        nome,
        celular,
        // Visitador só existe em casal (tela Casais visitadores).
        papel: "responsavel",
        senha_hash: await protegerSenha(senha),
        pessoa_id: ficha?.id ?? null,
      })
      .select("id")
      .single()
  ) as { id: string };
  if (!ficha) await ligarFichaPorCelular(criado.id);
  await registrar(usuario.id, "pessoa adicionada à equipe", criado.id);
  atualizarTela();
  return { ok: `${nome} foi adicionado(a).`, acesso: { nome, celular, senha } };
}

export async function alterarVoluntario(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const { equipeId, operacao, pessoaId } = lerFormulario(formulario, ["equipeId", "operacao", "pessoaId"]);
  const equipe = await listarEquipe();
  const alvo = equipe.find((m) => m.id === equipeId);
  if (!alvo) return { erro: "Pessoa não encontrada." };
  // Ligar a ficha não muda o acesso: vale também para quem tem cargo.
  const soFicha = ["ligarFicha", "desligarFicha", "precisaFicha", "naoPrecisaFicha"].includes(operacao);
  if (protegido(alvo) && operacao !== "senha" && !soFicha && alvo.id !== usuario.id) {
    return { erro: `O acesso de ${alvo.nome} só pode ser alterado por ele mesmo.` };
  }

  if (operacao === "senha") {
    const senha = gerarSenha();
    dados(
      await banco()
        .from("equipe")
        .update({ senha_hash: await protegerSenha(senha), falhas_login: 0, bloqueado_ate: null })
        .eq("id", alvo.id)
    );
    dados(await banco().from("sessoes").delete().eq("equipe_id", alvo.id));
    await registrar(usuario.id, "senha redefinida", alvo.id);
    return { ok: "Senha nova criada.", acesso: { nome: alvo.nome, celular: alvo.celular, senha } };
  }

  if (operacao === "ligarFicha") {
    const ficha = pessoaId ? await obterPessoa(pessoaId) : null;
    if (!ficha) return { erro: "Escolha a ficha." };
    const outro = equipe.find((m) => m.pessoa_id === ficha.id && m.id !== alvo.id);
    if (outro) return { erro: `Esta ficha já está ligada a ${outro.nome}.` };
    dados(await banco().from("equipe").update({ pessoa_id: ficha.id }).eq("id", alvo.id));
    await registrar(usuario.id, "equipe: ficha ligada", alvo.id);
    atualizarTela();
    return { ok: `${alvo.nome} ligado(a) à ficha de ${ficha.nome}.` };
  }
  if (operacao === "desligarFicha") {
    dados(await banco().from("equipe").update({ pessoa_id: null }).eq("id", alvo.id));
    await registrar(usuario.id, "equipe: ficha desligada", alvo.id);
    atualizarTela();
    return { ok: "Ficha desligada. A ficha continua salva em Pessoas." };
  }
  if (operacao === "naoPrecisaFicha" || operacao === "precisaFicha") {
    dados(await banco().from("equipe").update({ precisa_ficha: operacao === "precisaFicha" }).eq("id", alvo.id));
    await registrar(usuario.id, `equipe: ${operacao}`, alvo.id);
    atualizarTela();
    return { ok: "Alteração salva." };
  }

  const mudancas: Record<string, { papel?: string; ativo?: boolean }> = {
    desativar: { ativo: false },
    reativar: { ativo: true },
    tornarResponsavel: { papel: "responsavel" },
    tornarVisitador: { papel: "visitador" },
  };
  const mudanca = mudancas[operacao];
  if (!mudanca) return { erro: "Opção desconhecida." };

  if (operacao === "tornarVisitador" && !casalDe(await listarCasais(equipe), alvo.id)) {
    return { erro: "Visitador só existe em casal. Cadastre o casal na tela Casais visitadores." };
  }

  const perdeResponsavel = operacao === "desativar" || operacao === "tornarVisitador";
  const outrosResponsaveis = equipe.filter(
    (m) => m.id !== alvo.id && m.ativo && m.papel === "responsavel"
  );
  if (perdeResponsavel && alvo.papel === "responsavel" && outrosResponsaveis.length === 0) {
    return { erro: "Precisa sobrar pelo menos um responsável. Escolha outro antes." };
  }

  dados(await banco().from("equipe").update(mudanca).eq("id", alvo.id));
  if (operacao === "desativar") {
    dados(await banco().from("sessoes").delete().eq("equipe_id", alvo.id));
  }
  await registrar(usuario.id, `equipe: ${operacao}`, alvo.id);
  atualizarTela();
  return { ok: "Alteração salva." };
}
