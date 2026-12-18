import { primeiroNome, type Casal, type MembroEquipe, type Pessoa } from "@/lib/equipe/tipos";

// ---------------------------------------------------------------------------
// Ligação entre o acesso da equipe e a ficha de membro (regras puras)
// ---------------------------------------------------------------------------

const TRATAMENTOS = new Set([
  "pr", "pra", "pastor", "pastora", "dona", "d", "seu", "sr", "sra",
  "irmao", "irma", "diacono", "diaconisa", "dr", "dra", "tio", "tia", "presbitero",
]);

const normalizar = (texto: string) =>
  texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z\s]/g, " ");

/** Primeiro nome de verdade: "Pr. Marcelo Souza" → "marcelo". */
export function nomeDeChamada(nome: string): string {
  const palavras = normalizar(nome).split(/\s+/).filter(Boolean);
  return palavras.find((p) => !TRATAMENTOS.has(p)) ?? palavras[0] ?? "";
}

/** Mesmo celular e mesmo primeiro nome: um celular da família não liga a pessoa errada. */
export function mesmaPessoa(a: { nome: string; celular: string }, b: { nome: string; celular: string }): boolean {
  return Boolean(a.celular) && a.celular === b.celular && nomeDeChamada(a.nome) === nomeDeChamada(b.nome);
}

/** A ficha da pessoa da equipe, se houver uma só que combine (prefere a de membro). */
export function acharFicha<P extends Pick<Pessoa, "id" | "nome" | "celular" | "tipo">>(
  membro: { nome: string; celular: string },
  pessoas: P[],
  jaLigadas: ReadonlySet<string> = new Set()
): P | null {
  const candidatas = pessoas.filter((p) => !jaLigadas.has(p.id) && mesmaPessoa(membro, p));
  if (candidatas.length === 1) return candidatas[0];
  const membros = candidatas.filter((p) => p.tipo === "membro");
  return membros.length === 1 ? membros[0] : null;
}

export type SituacaoCadastro = "feito" | "so_visitante" | "falta" | "nao_precisa";

export function situacaoDoCadastro(
  membro: Pick<MembroEquipe, "precisa_ficha">,
  ficha: Pick<Pessoa, "tipo"> | null | undefined
): SituacaoCadastro {
  if (ficha?.tipo === "membro") return "feito";
  if (!membro.precisa_ficha) return "nao_precisa";
  return ficha ? "so_visitante" : "falta";
}

export const SITUACAO_CADASTRO_ROTULOS: Record<SituacaoCadastro, string> = {
  feito: "Cadastro de membro feito",
  so_visitante: "Só tem ficha de visitante",
  falta: "Falta o cadastro de membro",
  nao_precisa: "Não precisa de cadastro de membro",
};

/** Conta só quem está ativo e precisa da ficha. */
export function resumoDosCadastros(situacoes: { ativo: boolean; situacao: SituacaoCadastro }[]) {
  const contam = situacoes.filter((s) => s.ativo && s.situacao !== "nao_precisa");
  return { feitos: contam.filter((s) => s.situacao === "feito").length, total: contam.length };
}

/** Mensagem do WhatsApp para quem ainda não fez o cadastro de membro. */
export function conviteDeCadastro(nome: string, url: string): string {
  const chamada = nome.trim().split(/\s+/)[0] ?? "";
  return `Oi, ${chamada}! Tudo bem? Você que serve com a gente na equipe da Aliança, faz também o seu cadastro de membro? Leva só uns minutinhos: ${url}/membros`;
}

/** Etiqueta da ficha: "Equipe · Responsável" ou "Casal visitador · com Maria". */
export function rotuloDaEquipe(
  membro: Pick<MembroEquipe, "id" | "papel" | "ativo">,
  casais: Pick<Casal, "ele" | "ela" | "ativo">[]
): string | null {
  if (!membro.ativo) return null;
  const casal = casais.find((c) => c.ele.id === membro.id || c.ela.id === membro.id);
  if (casal) {
    const conjuge = casal.ele.id === membro.id ? casal.ela : casal.ele;
    return `Casal visitador · com ${primeiroNome(conjuge.nome)}`;
  }
  return membro.papel === "responsavel" ? "Equipe · Responsável" : "Equipe · Visitador";
}

// ---------------------------------------------------------------------------
// Meu perfil: o que ainda falta na própria ficha
// ---------------------------------------------------------------------------

/** Os dados fixos que todo mundo da equipe precisa ter na ficha. E-mail é opcional; "como conheceu" fica só para visitantes. */
export const CAMPOS_DO_PERFIL: [keyof Pessoa, string][] = [
  ["celular", "Celular"],
  ["data_nascimento", "Data de nascimento"],
  ["sexo", "Sexo"],
  ["estado_civil", "Estado civil"],
  ["cep", "CEP"],
  ["endereco", "Rua"],
  ["numero", "Número"],
  ["bairro", "Bairro"],
  ["cidade", "Cidade"],
  ["tipo_moradia", "Tipo de moradia"],
];

export function chavesFaltando(ficha: Partial<Pessoa> | null | undefined): (keyof Pessoa)[] {
  return CAMPOS_DO_PERFIL.filter(([campo]) => !String(ficha?.[campo] ?? "").trim()).map(([campo]) => campo);
}

export function camposFaltando(ficha: Partial<Pessoa> | null | undefined): string[] {
  const faltam = new Set(chavesFaltando(ficha));
  return CAMPOS_DO_PERFIL.filter(([campo]) => faltam.has(campo)).map(([, rotulo]) => rotulo);
}

/** "E-mail, CEP, Rua" → "e-mail, CEP, rua". */
export function listaDeCampos(rotulos: string[]): string {
  return rotulos.map((r) => (r === "CEP" ? r : r.toLowerCase())).join(", ");
}

/** Quem já viu a boas-vindas do primeiro acesso e tocou em "Fazer depois" passa a ver o aviso normal. */
export const cookieBoasVindas = (equipeId: string) => `boas-vindas-${equipeId}`;
