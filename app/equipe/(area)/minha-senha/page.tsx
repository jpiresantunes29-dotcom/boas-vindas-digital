import type { Metadata } from "next";
import { testarTodasAsMensagens, testarTodosOsEmails } from "@/app/actions/equipe/aniversarios";
import { trocarMinhaFoto } from "@/app/actions/equipe/fotos";
import { FormularioAcao } from "@/components/equipe/formularios";
import { FotoDaFicha } from "@/components/equipe/EscolherFoto";
import { FormularioTrocarSenha } from "@/components/equipe/acesso";
import { Secao, Titulo } from "@/components/equipe/layout";
import { enderecoDaFoto } from "@/lib/equipe/fotos";
import { exigirUsuario } from "@/lib/equipe/sessao";
import { descreverPapel, podeTestarMensagens } from "@/lib/equipe/tipos";
import { FormularioMeuPerfil } from "@/components/equipe/FormularioMeuPerfil";
import { camposFaltando, chavesFaltando, listaDeCampos } from "@/lib/equipe/ligacao";
import { BolinhaPendente } from "@/components/ui/BolinhaPendente";
import { obterPessoa } from "@/lib/equipe/pessoas";

export const metadata: Metadata = { title: "Meu perfil" };

// O teste manda ~16 mensagens com pausa entre elas.
export const maxDuration = 300;

export default async function PaginaMeuPerfil() {
  const usuario = await exigirUsuario();
  const ficha = usuario.pessoa_id ? await obterPessoa(usuario.pessoa_id) : null;
  // Sem ficha ainda: começa com o nome e o celular do acesso.
  const dadosIniciais = ficha ?? { nome: usuario.nome, celular: usuario.celular };
  const faltando = camposFaltando(ficha);
  const pendentes = chavesFaltando(ficha);
  const descricao =
    faltando.length > 0
      ? "Os campos com a bolinha vermelha ainda faltam. O aviso some quando todos estiverem preenchidos."
      : "Seus dados estão completos. Se algo mudou, é só editar e salvar.";
  return (
    <>
      <Titulo voltar="/equipe">Meu perfil</Titulo>

      <header className="flex items-start gap-4">
        <FotoDaFicha
          pessoa={{ nome: usuario.nome, tipo: "membro" }}
          foto={enderecoDaFoto(usuario, "equipe")}
          podeTrocar
          acao={trocarMinhaFoto}
        />
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-2xl font-semibold break-words text-ink">{usuario.nome}</p>
          <p className="text-base text-ink-muted">
            {descreverPapel(usuario)}
          </p>
          <p className="text-base text-ink-muted">Sua foto aparece para a equipe nas visitas.</p>
        </div>
      </header>

      {faltando.length > 0 && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-md border-2 border-[#c8261d] bg-error-soft px-4 py-3 text-ink"
        >
          <BolinhaPendente grande rotulo="Cadastro pendente" />
          <p className="text-base">
            <strong>Cadastro pendente.</strong> Falta preencher: {listaDeCampos(faltando)}.
          </p>
        </div>
      )}

      <Secao titulo="Meus dados" descricao={descricao}>
        <FormularioMeuPerfil key={ficha?.id ?? "nova"} ficha={dadosIniciais} pendentes={pendentes} />
      </Secao>

      <Secao titulo="Trocar minha senha">
        <FormularioTrocarSenha />
      </Secao>

      {podeTestarMensagens(usuario) && usuario.papel === "responsavel" && (
        <Secao
          titulo="Testar as mensagens"
          descricao="Manda para o seu WhatsApp e para o seu e-mail um exemplo de cada mensagem automática do sistema, com dados de mentira."
        >
          <FormularioAcao acao={testarTodasAsMensagens} botao="Testar todas as mensagens" variante="secundario" />
          <FormularioAcao acao={testarTodosOsEmails} botao="Testar todos os e-mails" variante="secundario" />
        </Secao>
      )}
    </>
  );
}
