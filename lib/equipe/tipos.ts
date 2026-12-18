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
  /** Ficha (de membro ou visitante) da mesma pessoa; nulo = sem ficha ligada. */
  pessoa_id: string | null;
  /** Falso para quem não é membro da igreja: não conta como cadastro faltando. */
  precisa_ficha: boolean;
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
  estado_civil: "solteiro" | "namorando" | "casado" | "viuvo" | "divorciado" | null;
  tipo_moradia: "casa" | "apartamento" | "condominio" | null;
  como_conheceu: "redes_sociais" | "convite" | "internet" | "outro" | null;
  como_conheceu_outro: string | null;
  convidado_por: string | null;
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

export type SituacaoVisita =
  | "aguardando"
  | "em_contato"
  | "marcada"
  | "confirmada"
  | "realizada"
  | "remarcar"
  | "cancelada";

export const SITUACAO_ROTULOS: Record<SituacaoVisita, string> = {
  aguardando: "Esperando um casal",
  em_contato: "Combinando o dia",
  marcada: "Marcada",
  confirmada: "Confirmada",
  realizada: "Realizada",
  remarcar: "Remarcar",
  cancelada: "Cancelada",
};

/** Visitas com dia marcado que ainda vão acontecer. */
export const SITUACOES_ABERTAS: SituacaoVisita[] = ["marcada", "confirmada"];

/** Pedidos de visita ainda sem dia: esperando um casal ou combinando com a pessoa. */
export const SITUACOES_PEDIDO: SituacaoVisita[] = ["aguardando", "em_contato"];

/** Tudo o que ainda não terminou. */
export const SITUACOES_EM_ANDAMENTO: SituacaoVisita[] = [...SITUACOES_PEDIDO, ...SITUACOES_ABERTAS, "remarcar"];

export type Resposta = "pendente" | "vou" | "nao_posso";

export type Visita = {
  id: string;
  pessoa_id: string;
  /** Nulos enquanto o casal ainda combina o dia com a pessoa. */
  data: string | null;
  hora: string | null;
  endereco: string;
  observacao: string | null;
  situacao: SituacaoVisita;
  lembrete_enviado_em: string | null;
  created_at: string;
  casal_id?: string | null;
  origem?: string | null;
  assumida_em?: string | null;
  lembrete_casais_em?: string | null;
  alerta_pastor_em?: string | null;
  lembrete_data_em?: string | null;
};

/** Visita que já tem dia e hora. */
export type VisitaComDia = Visita & { data: string; hora: string };

export function temDia<T extends Visita>(v: T): v is T & { data: string; hora: string } {
  return Boolean(v.data && v.hora);
}

export type MembroDoCasal = Pick<MembroEquipe, "id" | "nome" | "celular" | "foto_em" | "ativo">;

export type Casal = {
  id: string;
  ativo: boolean;
  ele: MembroDoCasal;
  ela: MembroDoCasal;
  created_at: string;
};

/** "João & Maria". */
export function nomeDoCasal(casal: Pick<Casal, "ele" | "ela">): string {
  return `${primeiroNome(casal.ele.nome)} & ${primeiroNome(casal.ela.nome)}`;
}

export type Escalado = {
  equipe_id: string;
  nome: string;
  celular: string;
  resposta: Resposta;
  foto_em: string | null;
};

export type VisitaCompleta = Visita & { pessoa: Pessoa; equipe: Escalado[]; casal: Casal | null };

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
