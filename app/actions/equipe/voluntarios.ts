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

const atualizarTela = () => revalidatePath("/equipe", "layout");

export async function adicionarVoluntario(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const campos = lerFormulario(formulario, ["nome", "celular", "papel"]);
  const nome = campos.nome.trim().slice(0, 120);
  const celular = celularDeAcesso.parse(campos.celular);
  if (nome.length < 2) return { erro: "Informe o nome." };
  if (celular.length < 10 || celular.length > 11) return { erro: "Informe o celular com DDD." };
  if ((await listarEquipe()).some((m) => m.celular === celular)) {
    return { erro: "Este celular já está na equipe." };
  }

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
      })
      .select("id")
      .single()
  ) as { id: string };
  await registrar(usuario.id, "pessoa adicionada à equipe", criado.id);
  atualizarTela();
  return { ok: `${nome} foi adicionado(a).`, acesso: { nome, celular, senha } };
}

export async function alterarVoluntario(_anterior: Estado, formulario: FormData): Promise<Estado> {
  const usuario = await exigirResponsavel();
  const { equipeId, operacao } = lerFormulario(formulario, ["equipeId", "operacao"]);
  const equipe = await listarEquipe();
  const alvo = equipe.find((m) => m.id === equipeId);
  if (!alvo) return { erro: "Pessoa não encontrada." };
  if (protegido(alvo) && operacao !== "senha" && alvo.id !== usuario.id) {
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
