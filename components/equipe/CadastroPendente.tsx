"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { completarCadastro } from "@/app/actions/equipe/perfil";
import { CamposPessoa } from "@/components/equipe/CamposPessoa";
import { Mensagem, useEnvio } from "@/components/equipe/formularios";
import { Botao } from "@/components/ui/Botao";
import { BolinhaPendente } from "@/components/ui/BolinhaPendente";
import type { Pessoa } from "@/lib/equipe/tipos";
import { cookieBoasVindas, listaDeCampos } from "@/lib/equipe/ligacao";
import { primeiroNome as primeiroNomeDe } from "@/lib/equipe/tipos";

const PAGINA_DO_PERFIL = "/equipe/minha-senha";
/** Guardado só enquanto a aba está aberta: na próxima vez que a pessoa entrar, o quadro abre de novo. */
const CHAVE_DEPOIS = "cadastro-fazer-depois";

type Props = {
  ficha: Partial<Pessoa>;
  faltando: string[];
  rotulos: string[];
  /** Entrou pela primeira vez e nunca fez nenhum cadastro: o quadro vira uma boas-vindas. */
  primeiraVez?: boolean;
  equipeId?: string;
};

// ---------------------------------------------------------------------------
// Faixa no topo de todas as telas
// ---------------------------------------------------------------------------

export function AvisoCadastroPendente({ rotulos }: { rotulos: string[] }) {
  const pagina = usePathname();
  if (pagina === PAGINA_DO_PERFIL) return null;
  return (
    <div
      role="status"
      className="nao-imprimir flex flex-col gap-3 rounded-md border-2 border-[#c8261d] bg-error-soft px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="flex items-start gap-2 text-base text-ink">
        <BolinhaPendente rotulo="Cadastro pendente" />
        <span>
          <strong>Falta completar o seu cadastro</strong> ({rotulos.length} {rotulos.length === 1 ? "item" : "itens"}:{" "}
          {listaDeCampos(rotulos)}).
        </span>
      </p>
      <Link
        href={PAGINA_DO_PERFIL}
        className="shrink-0 self-start rounded-full bg-ink px-5 py-2.5 text-base font-bold text-white sm:self-auto"
      >
        Completar agora
      </Link>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Quadro que abre ao entrar, só com o que falta
// ---------------------------------------------------------------------------

export function QuadroCompletarCadastro({ ficha, faltando, rotulos, primeiraVez = false, equipeId }: Props) {
  const pagina = usePathname();
  const router = useRouter();
  const [etapa, setEtapa] = useState<"boas-vindas" | "dados">(primeiraVez ? "boas-vindas" : "dados");
  const { estado, enviando, propsForm } = useEnvio(completarCadastro);
  const dialogo = useRef<HTMLDialogElement>(null);

  // Só depois de montar: o servidor não sabe se a pessoa já tocou em "Fazer depois" nesta visita.
  useEffect(() => {
    let depois = false;
    try {
      depois = sessionStorage.getItem(CHAVE_DEPOIS) === "sim";
    } catch {
      // Navegador sem acesso ao armazenamento: abre mesmo assim.
    }
    const el = dialogo.current;
    if (!depois && faltando.length > 0 && pagina !== PAGINA_DO_PERFIL && el && !el.open) el.showModal();
    // Só ao entrar; trocar de página não abre de novo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (estado.ok) router.refresh();
  }, [estado.ok, router]);

  // Fica montado mesmo depois de completar, para mostrar o "Tudo certo!".
  if (faltando.length === 0 && !estado.ok) return null;

  function fazerDepois() {
    try {
      sessionStorage.setItem(CHAVE_DEPOIS, "sim");
    } catch {}
    if (primeiraVez && equipeId) {
      document.cookie = `${cookieBoasVindas(equipeId)}=vista; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    }
    dialogo.current?.close();
  }

  const nome = primeiroNomeDe(ficha.nome ?? "");
  const titulo = estado.ok
    ? primeiraVez
      ? "Cadastro feito!"
      : "Tudo certo!"
    : primeiraVez
      ? etapa === "boas-vindas"
        ? `Que bom ter você na equipe${nome ? `, ${nome}` : ""}!`
        : "Conte um pouco sobre você"
      : "Complete o seu cadastro";

  return (
    <dialog
      ref={dialogo}
      aria-labelledby="titulo-completar"
      onCancel={(e) => {
        e.preventDefault();
        fazerDepois();
      }}
      className="m-auto max-h-[92dvh] w-[min(42rem,94vw)] overflow-y-auto rounded-xl bg-white p-0 text-ink shadow-2xl backdrop:bg-[#0c183c]/70"
    >
      <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b-2 border-border bg-ink px-5 py-4 text-white">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-bold tracking-[0.16em] text-[#aab2cc] uppercase">
            {primeiraVez ? "Primeiro acesso" : "Seu cadastro"}
          </p>
          <h2 id="titulo-completar" className="text-2xl font-extrabold">
            {titulo}
          </h2>
        </div>
        <button
          type="button"
          onClick={fazerDepois}
          className="flex shrink-0 items-center gap-2 rounded-full border-2 border-white/80 px-3 py-1.5 text-base font-bold text-white hover:bg-white hover:text-ink focus:outline-none focus-visible:ring-4 focus-visible:ring-white"
        >
          <span aria-hidden="true" className="text-xl leading-none">
            ×
          </span>
          {estado.ok ? "Fechar" : "Fazer depois"}
        </button>
      </div>

      {estado.ok ? (
        <div className="flex flex-col gap-5 p-5">
          <Mensagem estado={estado} />
          {primeiraVez && (
            <p className="text-lg">Agora é só usar o sistema. Que Deus abençoe o seu serviço na equipe! 🙏</p>
          )}
          <Botao type="button" onClick={() => dialogo.current?.close()}>
            Continuar
          </Botao>
        </div>
      ) : etapa === "boas-vindas" ? (
        <div className="flex flex-col gap-5 p-5">
          <p className="text-lg">Este é o sistema da equipe da Aliança Cristã Curitiba. É por aqui que você vai:</p>
          <ul className="flex flex-col gap-3 text-lg">
            {[
              "Acompanhar as visitas e a agenda da equipe",
              "Receber os avisos das visitas pelo WhatsApp e pelo e-mail",
              "Manter os seus dados de membro sempre em dia",
            ].map((item) => (
              <li key={item} className="flex items-start gap-3">
                <span aria-hidden="true" className="mt-1.5 size-2.5 shrink-0 rounded-full bg-ink" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <p className="rounded-md bg-[#f1f2f6] px-4 py-3 text-lg">
            Antes de começar, queremos conhecer você um pouco melhor. São alguns dados rápidos e leva uns 3 minutos.
          </p>
          <Botao type="button" onClick={() => setEtapa("dados")}>
            Começar meu cadastro
          </Botao>
          <Botao type="button" variante="secundario" onClick={fazerDepois}>
            Fazer depois
          </Botao>
        </div>
      ) : (
        <form {...propsForm} noValidate className="flex flex-col gap-5 p-5">
          {primeiraVez ? (
            <p className="text-lg">
              Confira o seu nome e o seu celular e preencha o resto. Só o e-mail e o complemento são opcionais.
            </p>
          ) : (
            <p className="text-lg">
              Faltam alguns dados seus para a igreja ter o seu cadastro completo:{" "}
              <strong>{listaDeCampos(rotulos)}</strong>. Leva só um minuto.
            </p>
          )}
          <CamposPessoa
            pessoa={ficha}
            erros={estado.campos}
            propria
            obrigatorios
            equipe
            somente={new Set([...(primeiraVez ? ["nome"] : []), ...faltando, ...(ficha.email ? [] : ["email"])])}
            pendentes={primeiraVez ? undefined : new Set(faltando)}
          />
          <Mensagem estado={estado} />
          <Botao type="submit" disabled={enviando}>
            {enviando ? "Salvando…" : primeiraVez ? "Concluir meu cadastro" : "Salvar meus dados"}
          </Botao>
        </form>
      )}
    </dialog>
  );
}
