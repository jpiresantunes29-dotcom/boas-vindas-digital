"use client";

import { useState, type InputHTMLAttributes } from "react";
import { OpcaoToggle } from "@/components/ui/OpcaoToggle";
import { Campo } from "@/components/ui/Campo";
import { BolinhaPendente } from "@/components/ui/BolinhaPendente";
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
  /** Ficha de quem é da equipe: os dados fixos são todos obrigatórios. */
  equipe?: boolean;
  /** Campos que ainda faltam: ganham a bolinha vermelha. */
  pendentes?: ReadonlySet<string>;
  /** Mostra só estes campos (o quadro de completar o cadastro). */
  somente?: ReadonlySet<string>;
};

/** Dados de uma ficha, usados pela equipe e pelo cadastro de membros. */
export function CamposPessoa({
  pessoa,
  erros = {},
  propria,
  obrigatorios,
  equipe,
  pendentes,
  somente,
}: CamposPessoaProps) {
  const mostrar = (nome: string) => !somente || somente.has(nome);
  const pendente = (nome: string) => Boolean(pendentes?.has(nome));
  const enderecoInteiro = !somente || ["cep", "endereco", "numero", "bairro", "cidade"].some((c) => somente.has(c));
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
    <Campo id={nome} rotulo={rotulo} {...extra} pendente={pendente(nome)} erro={erros[nome] ?? extra.erro}>
      <input id={nome} name={nome} className={classeInput} aria-invalid={Boolean(erros[nome])} {...props} />
    </Campo>
  );

  return (
    <>
      {mostrar("nome") &&
        campo(
          "nome",
          "Nome completo",
          { defaultValue: pessoa?.nome, autoComplete: auto("name") },
          { obrigatorio: true }
        )}
      {mostrar("celular") &&
        campo(
          "celular",
          "Celular com WhatsApp, com DDD",
          {
            type: "tel",
            defaultValue: pessoa?.celular,
            autoComplete: auto("tel"),
          },
          { obrigatorio: obrigatorios }
        )}
      {mostrar("email") &&
        campo("email", "E-mail (opcional)", {
          type: "email",
          inputMode: "email",
          defaultValue: pessoa?.email ?? "",
          autoComplete: auto("email"),
        })}
      {mostrar("data_nascimento") && (
        <CampoData
          id="data_nascimento"
          name="data_nascimento"
          rotulo="Data de nascimento"
          valorInicial={pessoa?.data_nascimento}
          obrigatorio={obrigatorios}
          propria={propria}
          erro={erros.data_nascimento}
          pendente={pendente("data_nascimento")}
        />
      )}
      {mostrar("sexo") && (
        <fieldset className="flex flex-col gap-2">
          <Legenda pendente={pendente("sexo")} erro={erros.sexo}>
            Sexo
          </Legenda>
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
      )}
      {mostrar("estado_civil") && (
        <Escolhas
          nome="estado_civil"
          legenda="Estado civil"
          opcoes={ESTADO_CIVIL_OPCOES}
          rotulos={ESTADO_CIVIL_ROTULOS}
          marcada={pessoa?.estado_civil}
          pendente={pendente("estado_civil")}
          erro={erros.estado_civil}
        />
      )}
      {enderecoInteiro && (
        <>
          {campo(
            "cep",
            equipe ? "CEP" : "CEP (opcional)",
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
          {campo("complemento", "Complemento (opcional)", {
            defaultValue: pessoa?.complemento ?? "",
          })}
          {campo("bairro", "Bairro", {
            value: bairro,
            onChange: (e) => setBairro(e.target.value),
          })}
          {campo("cidade", "Cidade", {
            value: cidade,
            onChange: (e) => setCidade(e.target.value),
          })}
        </>
      )}
      {mostrar("tipo_moradia") && (
        <Escolhas
          nome="tipo_moradia"
          legenda={equipe ? "Tipo de moradia" : "Tipo de moradia (opcional)"}
          opcoes={TIPO_MORADIA_OPCOES}
          rotulos={TIPO_MORADIA_ROTULOS}
          marcada={pessoa?.tipo_moradia}
          pendente={pendente("tipo_moradia")}
          erro={erros.tipo_moradia}
        />
      )}
    </>
  );
}

/** Título de um grupo de opções, com a bolinha de pendente e o erro. */
function Legenda({ pendente, erro, children }: { pendente?: boolean; erro?: string; children: React.ReactNode }) {
  return (
    <>
      <legend className="mb-1 flex items-center gap-2 font-medium">
        {pendente && <BolinhaPendente />}
        <span>{children}</span>
      </legend>
      {erro && (
        <p role="alert" className="flex items-start gap-1.5 text-base text-error">
          <span aria-hidden="true">⚠</span>
          <span>{erro}</span>
        </p>
      )}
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
  pendente,
  erro,
}: {
  nome: string;
  legenda: string;
  opcoes: readonly T[];
  rotulos: Record<T, string>;
  marcada?: T | null;
  aoEscolher?: (valor: T) => void;
  pendente?: boolean;
  erro?: string;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <Legenda pendente={pendente} erro={erro}>
        {legenda}
      </Legenda>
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
