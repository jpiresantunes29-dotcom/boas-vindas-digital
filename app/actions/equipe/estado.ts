/** Resposta de uma ação de formulário da área da equipe. */
export type Estado = {
  erro?: string;
  ok?: string;
  campos?: Record<string, string>;
  /** Senha recém-criada, mostrada uma única vez. */
  acesso?: { nome: string; celular: string; senha: string };
};
