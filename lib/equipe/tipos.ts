export type Papel = "responsavel" | "visitador";

export type MembroEquipe = {
  id: string;
  nome: string;
  celular: string;
  papel: Papel;
  ativo: boolean;
  /** Mantém o sistema: acesso de responsável, mas fora das visitas e dos avisos. */
  criador: boolean;
  /** Cargo de destaque, como "Pastor sênior"; nulo = só o papel. */
  cargo: string | null;
  /** Quando a foto de perfil foi trocada; nulo = sem foto. */
  foto_em: string | null;
};

export type Pessoa = {
  id: string;
  nome: string;
  celular: string;
  email: string | null;
  tipo: "visitante" | "membro";
  sexo: "masculino" | "feminino" | null;
  data_nascimento: string | null;
  endereco: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  cep: string | null;
  pedido_oracao: string | null;
  pediu_visita_em: string | null;
  observacoes: string | null;
  receber_mensagens: boolean;
  parou_mensagens_em: string | null;
  autorizacao_responsavel: boolean;
  /** Quando a foto de perfil foi trocada; nulo = sem foto. */
  foto_em: string | null;
  created_at: string;
};

export type SituacaoVisita = "marcada" | "confirmada" | "realizada" | "remarcar" | "cancelada";

export const SITUACAO_ROTULOS: Record<SituacaoVisita, string> = {
  marcada: "Marcada",
  confirmada: "Confirmada",
  realizada: "Realizada",
  remarcar: "Remarcar",
  cancelada: "Cancelada",
};

/** Visitas que ainda vão acontecer. */
export const SITUACOES_ABERTAS: SituacaoVisita[] = ["marcada", "confirmada"];

export type Resposta = "pendente" | "vou" | "nao_posso";

export type Visita = {
  id: string;
  pessoa_id: string;
  data: string;
  hora: string;
  endereco: string;
  observacao: string | null;
  situacao: SituacaoVisita;
  lembrete_enviado_em: string | null;
  created_at: string;
};

export type Escalado = {
  equipe_id: string;
  nome: string;
  celular: string;
  resposta: Resposta;
  foto_em: string | null;
};

export type VisitaCompleta = Visita & { pessoa: Pessoa; equipe: Escalado[] };

/** "Pastor sênior | Responsável", "Criador do sistema | Responsável" ou só o papel. */
export function descreverPapel(m: Pick<MembroEquipe, "papel" | "criador" | "cargo">): string {
  const papel = m.papel === "responsavel" ? "Responsável" : "Visitador";
  const destaque = m.cargo || (m.criador ? "Criador do sistema" : null);
  return destaque ? `${destaque} | ${papel}` : papel;
}

/** Criador e quem tem cargo só podem ter o acesso mudado por si mesmos. */
export const protegido = (m: Pick<MembroEquipe, "criador" | "cargo">) => m.criador || Boolean(m.cargo);

/** Quem pode testar todas as mensagens: o criador do sistema e quem tem cargo (o pastor sênior). */
export const podeTestarMensagens = (m: Pick<MembroEquipe, "criador" | "cargo">) => protegido(m);

export type ResultadoRelato = "realizada" | "remarcar" | "nao_aconteceu";

export const RESULTADO_ROTULOS: Record<ResultadoRelato, string> = {
  realizada: "A visita aconteceu",
  remarcar: "Precisa remarcar",
  nao_aconteceu: "Não aconteceu",
};

export type Relato = {
  id: string;
  visita_id: string;
  equipe_id: string | null;
  resultado: ResultadoRelato;
  texto: string | null;
  proximo_passo: string | null;
  created_at: string;
};

export type PedidoMudanca = {
  id: string;
  visita_id: string;
  equipe_id: string | null;
  texto: string;
  situacao: "pendente" | "aprovado" | "recusado";
  created_at: string;
};

export function enderecoDaPessoa(p: Pessoa): string {
  return [[p.endereco, p.numero].filter(Boolean).join(", "), p.complemento, p.bairro, p.cidade]
    .filter(Boolean)
    .join(", ");
}

const TRATAMENTOS =
  /^(dona|d\.|seu|sr\.?|sra\.?|irmão|irmã|pr\.?|pra\.?|pastor|pastora|diácono|diaconisa|dr\.?|dra\.?|tia|tio)$/i;

/** Como chamar a pessoa: "Dona Célia" e "Seu Antônio" não podem virar "Dona" e "Seu". */
export function primeiroNome(nome: string): string {
  const [primeiro = "", segundo] = nome.trim().split(/\s+/);
  return segundo && TRATAMENTOS.test(primeiro) ? `${primeiro} ${segundo}` : primeiro;
}
