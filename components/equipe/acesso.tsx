"use client";

import { criarPrimeiroAcesso, entrar, trocarSenha } from "@/app/actions/equipe/acesso";
import { FormularioAcao } from "@/components/equipe/formularios";
import { Campo } from "@/components/ui/Campo";
import { classeInput } from "@/components/ui/estilos";

function CampoTexto({
  nome,
  rotulo,
  dica,
  ...props
}: { nome: string; rotulo: string; dica?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Campo id={nome} rotulo={rotulo} dica={dica}>
      <input id={nome} name={nome} className={classeInput} required {...props} />
    </Campo>
  );
}

const SENHA = { type: "password", inputMode: "numeric", maxLength: 6 } as const;

export function FormularioEntrar() {
  return (
    <FormularioAcao acao={entrar} botao="Entrar">
      <CampoTexto nome="celular" rotulo="Seu celular, com DDD" type="tel" autoComplete="username" />
      <CampoTexto nome="senha" rotulo="Senha de 6 números" {...SENHA} autoComplete="current-password" />
    </FormularioAcao>
  );
}

export function FormularioPrimeiroAcesso() {
  return (
    <FormularioAcao acao={criarPrimeiroAcesso} botao="Criar meu acesso">
      <CampoTexto
        nome="chave"
        rotulo="Chave de instalação"
        dica="A mesma guardada na Vercel em CHAVE_PRIMEIRO_ACESSO."
        type="password"
        autoComplete="off"
      />
      <CampoTexto nome="nome" rotulo="Seu nome" autoComplete="name" />
      <CampoTexto nome="celular" rotulo="Seu celular, com DDD" type="tel" autoComplete="username" />
      <CampoTexto nome="senha" rotulo="Escolha 6 números" {...SENHA} autoComplete="new-password" />
    </FormularioAcao>
  );
}

export function FormularioTrocarSenha() {
  return (
    <FormularioAcao acao={trocarSenha} botao="Trocar senha">
      <CampoTexto nome="atual" rotulo="Senha atual" {...SENHA} autoComplete="current-password" />
      <CampoTexto nome="nova" rotulo="Senha nova, 6 números" {...SENHA} autoComplete="new-password" />
    </FormularioAcao>
  );
}
