"use client";

import { useEffect, useRef, useState } from "react";
import { useController, useForm, useWatch, type UseFormRegisterReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  visitanteSchema,
  SEXO_OPCOES,
  ESTADO_CIVIL_OPCOES,
  ESTADO_CIVIL_ROTULOS,
  COMO_CONHECEU_OPCOES,
  COMO_CONHECEU_ROTULOS,
  TIPO_MORADIA_OPCOES,
  TIPO_MORADIA_ROTULOS,
  type VisitanteInput,
} from "@/lib/validacao/visitanteSchema";
import { cadastrarVisitante } from "@/app/actions/visitantes";
import { useBuscaCEP } from "@/lib/cep/useBuscaCEP";
import { IGREJA } from "@/lib/config/igreja";
import { Campo } from "@/components/ui/Campo";
import { OpcaoToggle } from "@/components/ui/OpcaoToggle";
import { Botao } from "@/components/ui/Botao";
import { CampoData } from "@/components/ui/CampoData";
import { classeGradeOpcoes, classeInput, classeTextarea, classePainel } from "@/components/ui/estilos";

const VALORES_INICIAIS: VisitanteInput = {
  nome: "",
  celular: "",
  email: "",
  sexo: undefined,
  estadoCivil: undefined,
  dataNascimento: "",
  cep: "",
  endereco: "",
  numero: "",
  complemento: "",
  tipoMoradia: undefined,
  bairro: "",
  cidade: "Curitiba",
  comoConheceu: undefined,
  comoConheceuOutro: "",
  convidadoPor: "",
  outraIgreja: "",
  desejaSeUnir: false,
  desejaReceberVisita: false,
  pedidoOracao: "",
  // Sem resposta de início: a pessoa precisa escolher Sim ou Não.
  aceitaWhatsApp: undefined,
  aceitaMensagens: undefined,
  aceitaPrivacidade: false,
  empresa: "",
};

// ---------------------------------------------------------------------------
// Rascunho: o que foi digitado volta se a página recarregar
// ---------------------------------------------------------------------------

/**
 * Fica só nesta aba do navegador (sessionStorage): some quando a aba fecha e
 * quando o cadastro é enviado. O aceite do aviso de privacidade não é guardado,
 * para a pessoa marcar de novo.
 */
const CHAVE_RASCUNHO = "rascunho-visitante";

function lerRascunho(): Partial<VisitanteInput> | null {
  try {
    const texto = window.sessionStorage.getItem(CHAVE_RASCUNHO);
    return texto ? (JSON.parse(texto) as Partial<VisitanteInput>) : null;
  } catch {
    return null;
  }
}

function guardarRascunho(valores: Partial<VisitanteInput>) {
  try {
    const resto = { ...valores };
    delete resto.aceitaPrivacidade;
    delete resto.empresa;
    window.sessionStorage.setItem(CHAVE_RASCUNHO, JSON.stringify(resto));
  } catch {
    // Navegador sem espaço ou em modo privado: segue sem rascunho.
  }
}

function apagarRascunho() {
  try {
    window.sessionStorage.removeItem(CHAVE_RASCUNHO);
  } catch {
    // Nada a fazer.
  }
}

/** Máscara leve: só dígitos, no máximo 8, com hífen depois do 5º ("81000-000"). */
function mascararCEP(valor: string): string {
  const digitos = valor.replace(/\D/g, "").slice(0, 8);
  return digitos.length > 5 ? `${digitos.slice(0, 5)}-${digitos.slice(5)}` : digitos;
}

type PerguntaSimNaoProps = {
  id: string;
  pergunta: string;
  dica?: string;
  erro?: string;
  registro: UseFormRegisterReturn;
};

/** Pergunta obrigatória com dois botões grandes: Sim e Não, sem nenhum marcado de início. */
function PerguntaSimNao({ id, pergunta, dica, erro, registro }: PerguntaSimNaoProps) {
  return (
    <fieldset
      className="flex flex-col gap-2"
      aria-describedby={[dica ? `${id}-dica` : null, erro ? `${id}-erro` : null].filter(Boolean).join(" ") || undefined}
    >
      <legend className="text-[1.125rem] font-medium text-ink">
        {pergunta} <span aria-hidden="true" className="text-accent-text">*</span>
      </legend>
      {dica && (
        <p id={`${id}-dica`} className="text-base text-ink-muted">
          {dica}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        <OpcaoToggle rotulo="Sim" type="radio" value="sim" {...registro} />
        <OpcaoToggle rotulo="Não" type="radio" value="nao" {...registro} />
      </div>
      {erro && (
        <p id={`${id}-erro`} role="alert" className="flex items-start gap-1.5 text-base text-error">
          <span aria-hidden="true">⚠</span>
          <span>{erro}</span>
        </p>
      )}
    </fieldset>
  );
}

type FormularioVisitanteProps = {
  aoConcluir: (resultado: { nome: string; recorrente: boolean }) => void;
};

export function FormularioVisitante({ aoConcluir }: FormularioVisitanteProps) {
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const { buscar: buscarCEP, carregando: carregandoCEP, erro: erroCEP, setErro: setErroCEP } = useBuscaCEP();

  /** CEP cujo endereço já foi aplicado — evita nova busca (e sobrescrever edições) a cada blur. */
  const ultimoCEPPreenchido = useRef<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    setFocus,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<VisitanteInput>({
    resolver: zodResolver(visitanteSchema),
    defaultValues: VALORES_INICIAIS,
  });

  const comoConheceu = useWatch({ control, name: "comoConheceu" });
  const valores = useWatch({ control });

  // Devolve o rascunho ao abrir a página; depois, guarda a cada mudança.
  const rascunhoLido = useRef(false);
  useEffect(() => {
    const rascunho = lerRascunho();
    if (rascunho) reset({ ...VALORES_INICIAIS, ...rascunho });
    rascunhoLido.current = true;
  }, [reset]);
  useEffect(() => {
    if (rascunhoLido.current) guardarRascunho(valores);
  }, [valores]);
  const { field: nascimento } = useController({ control, name: "dataNascimento" });

  // O CEP precisa de onChange (máscara) e onBlur (busca) próprios, sem perder
  // os do React Hook Form — por isso os handlers do register são combinados.
  const { onChange: onChangeCEP, onBlur: onBlurCEP, ...registroCEP } = register("cep");

  const aoPreencherCEP = async (cepDigitado: string) => {
    const cep = cepDigitado.replace(/\D/g, "");
    if (cep.length !== 8 || cep === ultimoCEPPreenchido.current) return;

    const dados = await buscarCEP(cep);
    if (!dados) return;

    ultimoCEPPreenchido.current = cep;
    const opcoes = { shouldValidate: true, shouldDirty: true } as const;
    // Só preenche o que veio: CEP de cidade com CEP único volta sem logradouro
    // nem bairro, e isso não pode apagar o que a pessoa já digitou.
    if (dados.logradouro) setValue("endereco", dados.logradouro, opcoes);
    if (dados.bairro) setValue("bairro", dados.bairro, opcoes);
    if (dados.cidade) setValue("cidade", dados.cidade, opcoes);
    // Com a rua preenchida, o próximo passo é o número; sem ela, a própria rua.
    setFocus(dados.logradouro ? "numero" : "endereco");
  };

  const aoSubmeter = handleSubmit(async (dados) => {
    setErroEnvio(null);
    try {
      const resultado = await cadastrarVisitante(dados);
      if (resultado.ok) {
        apagarRascunho();
        aoConcluir({ nome: resultado.nome, recorrente: resultado.recorrente });
        return;
      }
      if (resultado.camposInvalidos) {
        for (const [campo, mensagem] of Object.entries(resultado.camposInvalidos)) {
          setError(campo as keyof VisitanteInput, { message: mensagem });
        }
      }
      setErroEnvio(resultado.erro);
    } catch {
      setErroEnvio(
        "Não conseguimos enviar agora. Seus dados continuam aqui — toque em enviar de novo."
      );
    }
  });

  return (
    <form onSubmit={aoSubmeter} noValidate className="flex flex-col gap-10">
      {/*
        Honeypot: invisível e fora da ordem de tabulação — só um bot preenche.
        O `name`/`id` renderizado é propositalmente diferente da chave "empresa"
        do formulário — navegadores usam esses atributos (mesmo em campos ocultos
        via CSS) para autofill de dados salvos de "empresa", o que preenchia o
        campo para visitantes reais e derrubava o cadastro como se fosse bot.
      */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="verificacao-extra">Deixe este campo em branco</label>
        <input
          type="text"
          tabIndex={-1}
          autoComplete="off"
          {...register("empresa")}
          id="verificacao-extra"
          name="verificacao-extra"
        />
      </div>

      <section className={classePainel}>
        <h2 className="text-xl font-semibold text-ink">Seus dados</h2>

        <Campo id="nome" rotulo="Nome completo" obrigatorio erro={errors.nome?.message}>
          <input
            id="nome"
            type="text"
            autoComplete="name"
            className={classeInput}
            aria-invalid={Boolean(errors.nome)}
            aria-describedby={errors.nome ? "nome-erro" : undefined}
            {...register("nome")}
          />
        </Campo>

        <Campo id="celular" rotulo="Celular / WhatsApp" obrigatorio erro={errors.celular?.message}>
          <input
            id="celular"
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            placeholder="(41) 99999-9999"
            className={classeInput}
            aria-invalid={Boolean(errors.celular)}
            aria-describedby={errors.celular ? "celular-erro" : undefined}
            {...register("celular")}
          />
        </Campo>

        <Campo id="email" rotulo="E-mail (opcional)" erro={errors.email?.message}>
          <input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            className={classeInput}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "email-erro" : undefined}
            {...register("email")}
          />
        </Campo>
      </section>

      <section className={classePainel}>
        <h2 className="text-xl font-semibold text-ink">Um pouco sobre você</h2>

        <fieldset className="flex flex-col gap-2">
          <legend className="text-[1.125rem] font-medium text-ink">Sexo</legend>
          <div className={classeGradeOpcoes}>
            <OpcaoToggle rotulo="Masculino" type="radio" value={SEXO_OPCOES[0]} {...register("sexo")} />
            <OpcaoToggle rotulo="Feminino" type="radio" value={SEXO_OPCOES[1]} {...register("sexo")} />
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="text-[1.125rem] font-medium text-ink">Estado civil</legend>
          <div className={classeGradeOpcoes}>
            {ESTADO_CIVIL_OPCOES.map((opcao) => (
              <OpcaoToggle
                key={opcao}
                rotulo={ESTADO_CIVIL_ROTULOS[opcao]}
                type="radio"
                value={opcao}
                {...register("estadoCivil")}
              />
            ))}
          </div>
        </fieldset>

        <CampoData
          id="dataNascimento"
          rotulo="Data de nascimento"
          obrigatorio
          propria
          valorInicial={nascimento.value}
          aoMudar={nascimento.onChange}
          erro={errors.dataNascimento?.message}
        />
      </section>

      <section className={classePainel}>
        <h2 className="text-xl font-semibold text-ink">Onde te encontrar</h2>
        <p className="-mt-3 text-base text-ink-muted">
          Usamos para organizar as visitas da nossa equipe.
        </p>

        <Campo
          id="cep"
          rotulo="CEP (opcional)"
          dica="Preencha para autocompletar o endereço."
          erro={errors.cep?.message || (erroCEP ? erroCEP : undefined)}
        >
          {/*
            readOnly (e não disabled) durante a busca: disabled tira o foco do
            campo e faz o React Hook Form tratar o valor como undefined.
          */}
          <input
            id="cep"
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={9}
            placeholder="00000-000"
            className={classeInput}
            readOnly={carregandoCEP}
            aria-busy={carregandoCEP}
            aria-invalid={Boolean(errors.cep || erroCEP)}
            aria-describedby={errors.cep || erroCEP ? "cep-dica cep-erro" : "cep-dica"}
            {...registroCEP}
            onChange={(e) => {
              const mascarado = mascararCEP(e.target.value);
              if (mascarado !== e.target.value) e.target.value = mascarado;
              if (erroCEP) setErroCEP(null);
              void onChangeCEP(e);
            }}
            onBlur={(e) => {
              void onBlurCEP(e);
              void aoPreencherCEP(e.target.value);
            }}
          />
          <p aria-live="polite" className="text-base text-ink-muted empty:sr-only">
            {carregandoCEP && "Buscando endereço…"}
          </p>
        </Campo>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-[1fr_auto]">
          <Campo id="endereco" rotulo="Endereço" obrigatorio erro={errors.endereco?.message}>
            <input
              id="endereco"
              type="text"
              autoComplete="street-address"
              className={classeInput}
              aria-invalid={Boolean(errors.endereco)}
              aria-describedby={errors.endereco ? "endereco-erro" : undefined}
              {...register("endereco")}
            />
          </Campo>
          <Campo id="numero" rotulo="Número" obrigatorio erro={errors.numero?.message}>
            <input
              id="numero"
              type="text"
              inputMode="numeric"
              autoComplete="address-line2"
              className={`${classeInput} sm:w-28`}
              aria-invalid={Boolean(errors.numero)}
              aria-describedby={errors.numero ? "numero-erro" : undefined}
              {...register("numero")}
            />
          </Campo>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="text-[1.125rem] font-medium text-ink">Tipo de moradia (opcional)</legend>
          <div className={classeGradeOpcoes}>
            {TIPO_MORADIA_OPCOES.map((opcao) => (
              <OpcaoToggle
                key={opcao}
                rotulo={TIPO_MORADIA_ROTULOS[opcao]}
                type="radio"
                value={opcao}
                {...register("tipoMoradia")}
              />
            ))}
          </div>
        </fieldset>

        <Campo
          id="complemento"
          rotulo="Complemento (opcional)"
          dica="Apartamento, bloco, condomínio ou ponto de referência."
          erro={errors.complemento?.message}
        >
          <input id="complemento" type="text" className={classeInput} {...register("complemento")} />
        </Campo>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Campo id="bairro" rotulo="Bairro (opcional)" erro={errors.bairro?.message}>
            <input id="bairro" type="text" className={classeInput} {...register("bairro")} />
          </Campo>
          <Campo id="cidade" rotulo="Cidade (opcional)" erro={errors.cidade?.message}>
            <input id="cidade" type="text" className={classeInput} {...register("cidade")} />
          </Campo>
        </div>
      </section>

      <section className={classePainel}>
        <h2 className="text-xl font-semibold text-ink">Sobre sua visita</h2>

        <fieldset className="flex flex-col gap-2">
          <legend className="text-[1.125rem] font-medium text-ink">Como conheceu a igreja?</legend>
          <div className={classeGradeOpcoes}>
            {COMO_CONHECEU_OPCOES.map((opcao) => (
              <OpcaoToggle
                key={opcao}
                rotulo={COMO_CONHECEU_ROTULOS[opcao]}
                type="radio"
                value={opcao}
                {...register("comoConheceu")}
              />
            ))}
          </div>
        </fieldset>

        {comoConheceu === "convite" && (
          <Campo
            id="convidadoPor"
            rotulo="Nome e telefone de quem convidou"
            obrigatorio
            erro={errors.convidadoPor?.message}
          >
            <input
              id="convidadoPor"
              type="text"
              className={classeInput}
              aria-invalid={Boolean(errors.convidadoPor)}
              aria-describedby={errors.convidadoPor ? "convidadoPor-erro" : undefined}
              {...register("convidadoPor")}
            />
          </Campo>
        )}

        {comoConheceu === "outro" && (
          <Campo
            id="comoConheceuOutro"
            rotulo="Conte como você conheceu a igreja"
            obrigatorio
            erro={errors.comoConheceuOutro?.message}
          >
            <input
              id="comoConheceuOutro"
              type="text"
              className={classeInput}
              aria-invalid={Boolean(errors.comoConheceuOutro)}
              aria-describedby={errors.comoConheceuOutro ? "comoConheceuOutro-erro" : undefined}
              {...register("comoConheceuOutro")}
            />
          </Campo>
        )}

        <Campo
          id="outraIgreja"
          rotulo="Pertence a alguma igreja? Qual? (opcional)"
          erro={errors.outraIgreja?.message}
        >
          <input id="outraIgreja" type="text" className={classeInput} {...register("outraIgreja")} />
        </Campo>
      </section>

      <section className={classePainel}>
        <h2 className="text-xl font-semibold text-ink">Como podemos te ajudar</h2>

        <fieldset className="flex flex-col gap-2">
          <legend className="text-[1.125rem] font-medium text-ink">
            Gostaria de <span aria-hidden="true" className="text-accent-text">*</span>
          </legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <OpcaoToggle rotulo="Me unir a essa igreja" {...register("desejaSeUnir")} />
            <OpcaoToggle rotulo="Receber uma visita" {...register("desejaReceberVisita")} />
          </div>
          {errors.desejaSeUnir && (
            <p role="alert" className="flex items-start gap-1.5 text-base text-error">
              <span aria-hidden="true">⚠</span>
              <span>{errors.desejaSeUnir.message}</span>
            </p>
          )}
        </fieldset>

        <Campo id="pedidoOracao" rotulo="Pedido de oração (opcional)" erro={errors.pedidoOracao?.message}>
          <textarea
            id="pedidoOracao"
            className={classeTextarea}
            placeholder="Abra seu coração — estaremos orando por você e sua família."
            {...register("pedidoOracao")}
          />
        </Campo>
      </section>

      <section className={classePainel}>
        <h2 className="text-xl font-semibold text-ink">Para finalizar</h2>

        <PerguntaSimNao
          id="aceitaWhatsApp"
          pergunta="Quer receber a confirmação do seu cadastro no WhatsApp?"
          dica="A mensagem vai para o celular informado acima."
          erro={errors.aceitaWhatsApp?.message}
          registro={register("aceitaWhatsApp")}
        />

        <PerguntaSimNao
          id="aceitaMensagens"
          pergunta="Quer receber mensagens da igreja, como parabéns de aniversário?"
          erro={errors.aceitaMensagens?.message}
          registro={register("aceitaMensagens")}
        />

        {/*
          Consentimento LGPD: checkbox comum com label ao lado (e não o
          OpcaoToggle) para o link do aviso funcionar dentro do texto.
        */}
        <div className="flex flex-col gap-1.5">
          <div
            className="flex items-start gap-3 rounded-md border border-border bg-white px-4 py-4
              has-[:checked]:border-accent has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent
              has-[[aria-invalid=true]]:border-error"
          >
            <input
              id="aceitaPrivacidade"
              type="checkbox"
              className="mt-0.5 size-5 shrink-0 cursor-pointer accent-ink"
              aria-invalid={Boolean(errors.aceitaPrivacidade)}
              aria-describedby={errors.aceitaPrivacidade ? "aceitaPrivacidade-erro" : undefined}
              {...register("aceitaPrivacidade")}
            />
            <label
              htmlFor="aceitaPrivacidade"
              className="flex-1 cursor-pointer text-[1.125rem] leading-snug text-ink"
            >
              Li e concordo com o{" "}
              <a
                href="/privacidade"
                target="_blank"
                rel="noopener"
                className="font-medium underline decoration-accent underline-offset-2 hover:text-accent-text"
              >
                aviso de privacidade
                <span className="sr-only"> (abre em nova aba)</span>
              </a>
              . Autorizo a {IGREJA.nome} a usar meus dados — inclusive informações sobre fé e
              pedidos de oração — apenas para contato e acompanhamento pastoral.
              <span aria-hidden="true" className="text-accent-text">
                {" "}
                *
              </span>
            </label>
          </div>
          {errors.aceitaPrivacidade && (
            <p
              id="aceitaPrivacidade-erro"
              role="alert"
              className="flex items-start gap-1.5 text-base text-error"
            >
              <span aria-hidden="true">⚠</span>
              <span>{errors.aceitaPrivacidade.message}</span>
            </p>
          )}
        </div>
      </section>

      {erroEnvio && (
        <p role="alert" className="rounded-md border border-error bg-error-soft px-4 py-3 text-base text-error">
          {erroEnvio}
        </p>
      )}

      <div className="sticky bottom-0 -mx-4 border-t border-border bg-white px-4 py-4 backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:p-0">
        <Botao type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? "Enviando…" : "Enviar"}
        </Botao>
      </div>
    </form>
  );
}
