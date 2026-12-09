import type { Metadata } from "next";
import { trocarMinhaFoto } from "@/app/actions/equipe/fotos";
import { FotoDaFicha } from "@/components/equipe/EscolherFoto";
import { FormularioTrocarSenha } from "@/components/equipe/acesso";
import { Secao, Titulo } from "@/components/equipe/layout";
import { enderecoDaFoto } from "@/lib/equipe/fotos";
import { exigirUsuario } from "@/lib/equipe/sessao";
import { descreverPapel } from "@/lib/equipe/tipos";

export const metadata: Metadata = { title: "Meu perfil" };

export default async function PaginaMeuPerfil() {
  const usuario = await exigirUsuario();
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
          <p className="font-display text-2xl font-semibold break-words text-navy">{usuario.nome}</p>
          <p className="text-base text-ink-muted">
            {descreverPapel(usuario)}
          </p>
          <p className="text-base text-ink-muted">Sua foto aparece para a equipe nas visitas.</p>
        </div>
      </header>

      <Secao titulo="Trocar minha senha">
        <FormularioTrocarSenha />
      </Secao>
    </>
  );
}
