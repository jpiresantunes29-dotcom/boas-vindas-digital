import "server-only";
import { banco, dados, idValido } from "@/lib/equipe/banco";
import type { Pessoa } from "@/lib/equipe/tipos";

const PAGINA = 1000;

/** O Supabase devolve no máximo 1000 linhas por vez. */
export async function listarPessoas(): Promise<Pessoa[]> {
  const todas: Pessoa[] = [];
  for (let inicio = 0; ; inicio += PAGINA) {
    const parte = dados(
      await banco()
        .from("pessoas")
        .select("*")
        .order("nome")
        .order("id")
        .range(inicio, inicio + PAGINA - 1)
    ) as Pessoa[];
    todas.push(...parte);
    if (parte.length < PAGINA) return todas;
  }
}

export async function obterPessoa(id: string): Promise<Pessoa | null> {
  if (!idValido(id)) return null;
  return dados(await banco().from("pessoas").select("*").eq("id", id).maybeSingle()) as Pessoa | null;
}

export function semAcentos(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

export function filtrarPessoas(pessoas: Pessoa[], busca: string): Pessoa[] {
  const termo = semAcentos(busca.trim());
  if (!termo) return pessoas;
  const digitos = termo.replace(/\D/g, "");
  return pessoas.filter(
    (p) =>
      semAcentos(p.nome).includes(termo) || (digitos.length >= 4 && p.celular.includes(digitos))
  );
}

// ---------------------------------------------------------------------------
// Cadastro de membro (pelo próprio membro ou pela equipe)
// ---------------------------------------------------------------------------

export type DadosMembro = {
  nome: string;
  celular: string;
  data_nascimento: string | null;
  sexo?: "masculino" | "feminino" | null;
  endereco?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  cep?: string | null;
  email?: string | null;
  estado_civil?: Pessoa["estado_civil"];
  tipo_moradia?: Pessoa["tipo_moradia"];
  como_conheceu?: Pessoa["como_conheceu"];
  como_conheceu_outro?: string | null;
  convidado_por?: string | null;
  pedido_oracao?: string | null;
  pediu_visita?: boolean;
  receber_mensagens: boolean;
};

const normalizarNome = (nome: string) => nome.trim().replace(/\s+/g, " ").toLowerCase();

/** Acha a ficha da mesma pessoa (celular, nome e nascimento). */
export async function acharPessoa(
  membro: Pick<DadosMembro, "nome" | "celular" | "data_nascimento">
): Promise<Pessoa | null> {
  const candidatas = dados(
    await banco().from("pessoas").select("*").eq("celular", membro.celular)
  ) as Pessoa[];
  return (
    candidatas.find(
      (p) =>
        normalizarNome(p.nome) === normalizarNome(membro.nome) &&
        p.data_nascimento === membro.data_nascimento
    ) ?? null
  );
}

/**
 * Cadastra um membro sem duplicar quem já é visitante. Numa ficha existente,
 * só preenche o que estava vazio: o formulário é público, então ele não pode
 * trocar o endereço de ninguém nem desfazer um pedido de parar mensagens.
 */
/** O que a pessoa era antes deste cadastro. */
export type SituacaoAnterior = "nova" | "visitante" | "membro";

export type MembroSalvo = {
  id: string;
  antes: SituacaoAnterior;
  /** Já tinha pedido para não receber mensagens. */
  parouMensagens: boolean;
};

export async function salvarMembro(membro: DadosMembro): Promise<MembroSalvo> {
  const existente = await acharPessoa(membro);
  const { pediu_visita, ...ficha } = membro;
  const agora = new Date().toISOString();

  if (!existente) {
    const criada = dados(
      await banco()
        .from("pessoas")
        .insert({
          ...ficha,
          nome: membro.nome.trim(),
          tipo: "membro",
          pediu_visita_em: pediu_visita ? agora : null,
        })
        .select("id")
        .single()
    ) as { id: string };
    return { id: criada.id, antes: "nova", parouMensagens: false };
  }

  const novos: Partial<Pessoa> = { tipo: "membro" };
  if (!existente.sexo && membro.sexo) novos.sexo = membro.sexo;
  if (!existente.endereco && membro.endereco) {
    novos.endereco = membro.endereco;
    novos.numero = membro.numero ?? null;
    novos.complemento = membro.complemento ?? null;
    novos.bairro = membro.bairro ?? null;
    novos.cidade = membro.cidade ?? null;
    novos.cep = membro.cep ?? null;
    if (membro.tipo_moradia) novos.tipo_moradia = membro.tipo_moradia;
  }
  if (!existente.email && membro.email) novos.email = membro.email;
  if (!existente.estado_civil && membro.estado_civil) novos.estado_civil = membro.estado_civil;
  if (!existente.tipo_moradia && membro.tipo_moradia) novos.tipo_moradia = membro.tipo_moradia;
  if (!existente.como_conheceu && membro.como_conheceu) {
    novos.como_conheceu = membro.como_conheceu;
    novos.como_conheceu_outro = membro.como_conheceu_outro ?? null;
    novos.convidado_por = membro.convidado_por ?? null;
  }
  // Um pedido de oração novo se junta ao anterior, sem apagar o que já estava lá.
  const pedido = membro.pedido_oracao?.trim();
  if (pedido && !existente.pedido_oracao?.includes(pedido)) {
    novos.pedido_oracao = existente.pedido_oracao ? `${existente.pedido_oracao}\n\n${pedido}` : pedido;
  }
  if (pediu_visita && !existente.pediu_visita_em) novos.pediu_visita_em = agora;
  // Quem já pediu para parar continua com "não": o formulário público não desfaz o pedido.
  if (membro.receber_mensagens && !existente.parou_mensagens_em) novos.receber_mensagens = true;

  dados(
    await banco()
      .from("pessoas")
      .update({ ...novos, updated_at: agora })
      .eq("id", existente.id)
  );
  return {
    id: existente.id,
    antes: existente.tipo === "membro" ? "membro" : "visitante",
    parouMensagens: Boolean(existente.parou_mensagens_em) || !existente.receber_mensagens,
  };
}
