"use client";

import { useState, type InputHTMLAttributes } from "react";
import { OpcaoToggle } from "@/components/ui/OpcaoToggle";
import { Campo } from "@/components/ui/Campo";
import { CampoData } from "@/components/ui/CampoData";
import { classeGradeOpcoes, classeInput } from "@/components/ui/estilos";
import { useBuscaCEP } from "@/lib/cep/useBuscaCEP";
import type { Pessoa } from "@/lib/equipe/tipos";
import {
  ESTADO_CIVIL_OPCOES,
  ESTADO_CIVIL_ROTULOS,
  TIPO_MORADIA_OPCOES,
  TIPO_MORADIA_ROTULOS,
} from "@/lib/validacao/visitanteSchema";

type CamposPessoaProps = {
  pessoa?: Partial<Pessoa> | null;
  erros?: Record<string, string>;
  /** Quem preenche são os próprios dados: liga o preenchimento automático. */
  propria?: boolean;
  /** No cadastro de membro, celular e nascimento são obrigatórios. */
  obrigatorios?: boolean;
};

/** Dados de uma ficha, usados pela equipe e pelo cadastro de membros. */
export function CamposPessoa({ pessoa, erros = {}, propria, obrigatorios }: CamposPessoaProps) {
  const { buscar, carregando, erro: erroCEP } = useBuscaCEP();
  const [rua, setRua] = useState(pessoa?.endereco ?? "");
  const [bairro, setBairro] = useState(pessoa?.bairro ?? "");
  const [cidade, setCidade] = useState(pessoa?.cidade ?? "");

  async function preencher(cep: string) {
    const dados = await buscar(cep);
    if (!dados) return;
    if (dados.logradouro) setRua(dados.logradouro);
    if (dados.bairro) setBairro(dados.bairro);
    if (dados.cidade) setCidade(dados.cidade);
  }

  const auto = (valor: string) => (propria ? valor : "off");
  const campo = (
    nome: string,
    rotulo: string,
    props: InputHTMLAttributes<HTMLInputElement>,
    extra: { obrigatorio?: boolean; dica?: string; erro?: string } = {}
  ) => (
    <Campo id={nome} rotulo={rotulo} {...extra} erro={erros[nome] ?? extra.erro}>
      <input
        id={nome}
        name={nome}
        className={classeInput}
        aria-invalid={Boolean(erros[nome])}
        {...props}
      />
    </Campo>
  );

  return (
    <>
      {campo(
        "nome",
        "Nome completo",
        { defaultValue: pessoa?.nome, autoComplete: auto("name") },
        { obrigatorio: true }
      )}
      {campo(
        "celular",
        "Celular com WhatsApp, com DDD",
        { type: "tel", defaultValue: pessoa?.celular, autoComplete: auto("tel") },
        { obrigatorio: obrigatorios }
      )}
      {campo("email", "E-mail (opcional)", {
        type: "email",
        inputMode: "email",
        defaultValue: pessoa?.email ?? "",
        autoComplete: auto("email"),
      })}
      <CampoData
        id="data_nascimento"
        name="data_nascimento"
        rotulo="Data de nascimento"
        valorInicial={pessoa?.data_nascimento}
        obrigatorio={obrigatorios}
        propria={propria}
        erro={erros.data_nascimento}
      />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-medium">Sexo</legend>
        <div className={classeGradeOpcoes}>
          {(["masculino", "feminino"] as const).map((sexo) => (
            <OpcaoToggle
              key={sexo}
              type="radio"
              name="sexo"
              value={sexo}
              defaultChecked={pessoa?.sexo === sexo}
              rotulo={sexo === "masculino" ? "Masculino" : "Feminino"}
            />
          ))}
        </div>
      </fieldset>
      <Escolhas
        nome="estado_civil"
        legenda="Estado civil"
        opcoes={ESTADO_CIVIL_OPCOES}
        rotulos={ESTADO_CIVIL_ROTULOS}
        marcada={pessoa?.estado_civil}
      />
      {campo(
        "cep",
        "CEP (opcional)",
        {
          inputMode: "numeric",
          maxLength: 9,
          defaultValue: pessoa?.cep ?? "",
          autoComplete: auto("postal-code"),
          onBlur: (e) => preencher(e.target.value),
          "aria-busy": carregando,
        },
        { dica: "Preenche a rua sozinho.", erro: erroCEP ?? undefined }
      )}
      {campo("endereco", "Rua", {
        value: rua,
        onChange: (e) => setRua(e.target.value),
        autoComplete: auto("address-line1"),
      })}
      {campo("numero", "Número", { defaultValue: pessoa?.numero ?? "" })}
      {campo("complemento", "Complemento (opcional)", { defaultValue: pessoa?.complemento ?? "" })}
      {campo("bairro", "Bairro", { value: bairro, onChange: (e) => setBairro(e.target.value) })}
      {campo("cidade", "Cidade", { value: cidade, onChange: (e) => setCidade(e.target.value) })}
      <Escolhas
        nome="tipo_moradia"
        legenda="Tipo de moradia (opcional)"
        opcoes={TIPO_MORADIA_OPCOES}
        rotulos={TIPO_MORADIA_ROTULOS}
        marcada={pessoa?.tipo_moradia}
      />
    </>
  );
}

/** Grupo de botões de "escolher um". */
export function Escolhas<T extends string>({
  nome,
  legenda,
  opcoes,
  rotulos,
  marcada,
  aoEscolher,
}: {
  nome: string;
  legenda: string;
  opcoes: readonly T[];
  rotulos: Record<T, string>;
  marcada?: T | null;
  aoEscolher?: (valor: T) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 font-medium">{legenda}</legend>
      <div className={classeGradeOpcoes}>
        {opcoes.map((opcao) => (
          <OpcaoToggle
            key={opcao}
            type="radio"
            name={nome}
            value={opcao}
            defaultChecked={marcada === opcao}
            onChange={aoEscolher ? () => aoEscolher(opcao) : undefined}
            rotulo={rotulos[opcao]}
          />
        ))}
      </div>
    </fieldset>
  );
}
