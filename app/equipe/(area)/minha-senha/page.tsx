import { FormularioTrocarSenha } from "@/components/equipe/acesso";
import { Titulo } from "@/components/equipe/layout";

export default function PaginaMinhaSenha() {
  return (
    <>
      <Titulo voltar="/equipe">Trocar minha senha</Titulo>
      <FormularioTrocarSenha />
    </>
  );
}
