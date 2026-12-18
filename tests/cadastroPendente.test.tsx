import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QuadroCompletarCadastro } from "@/components/equipe/CadastroPendente";
import { camposFaltando, chavesFaltando } from "@/lib/equipe/ligacao";

vi.mock("@/app/actions/equipe/perfil", () => ({ completarCadastro: vi.fn(async () => ({})) }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/equipe",
  useRouter: () => ({ refresh: vi.fn() }),
}));

beforeEach(() => {
  // O jsdom não abre <dialog> sozinho.
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
});

const FICHA = { nome: "Ana Lima", celular: "41999990000", email: "ana@ex.com", data_nascimento: "1980-01-02" };

describe("cadastro pendente da equipe", () => {
  it("não pede 'como conheceu' e lista só o que falta", () => {
    const faltam = chavesFaltando({ ...FICHA, sexo: "feminino", estado_civil: "casado", cep: "81000000", endereco: "Rua", numero: "1", bairro: "B", cidade: "C" });
    expect(faltam).toEqual(["tipo_moradia"]);
    expect(camposFaltando(null)).not.toContain("Como conheceu a igreja");
  });

  it("abre ao entrar só com os campos que faltam e fecha com 'Fazer depois'", async () => {
    const faltando = chavesFaltando(FICHA);
    render(<QuadroCompletarCadastro ficha={FICHA} faltando={faltando} rotulos={camposFaltando(FICHA)} />);
    const dialogo = screen.getByRole("dialog", { hidden: true });
    expect(dialogo).toHaveAttribute("open");
    expect(screen.queryByLabelText(/e-mail/i)).toBeNull();
    expect(screen.getByLabelText(/bairro/i)).toBeInTheDocument();
    expect(screen.getByText("Tipo de moradia")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /fazer depois/i }));
    expect(dialogo).not.toHaveAttribute("open");
    expect(sessionStorage.getItem("cadastro-fazer-depois")).toBe("sim");
  });

  it("não abre de novo na mesma visita depois do 'Fazer depois'", () => {
    sessionStorage.setItem("cadastro-fazer-depois", "sim");
    render(<QuadroCompletarCadastro ficha={FICHA} faltando={chavesFaltando(FICHA)} rotulos={[]} />);
    expect(screen.getByRole("dialog", { hidden: true })).not.toHaveAttribute("open");
  });

  it("não aparece com o cadastro completo", () => {
    const { container } = render(<QuadroCompletarCadastro ficha={FICHA} faltando={[]} rotulos={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("primeiro acesso (adicionado só com nome e celular)", () => {
  const SO_ACESSO = { nome: "Carlos Souza", celular: "41988887777" };

  it("abre com boas-vindas e, ao começar, pede tudo, inclusive o nome", async () => {
    render(
      <QuadroCompletarCadastro ficha={SO_ACESSO} faltando={chavesFaltando(null)} rotulos={camposFaltando(null)} primeiraVez equipeId="e1" />
    );
    expect(screen.getByRole("heading", { name: /que bom ter você na equipe, carlos/i, hidden: true })).toBeInTheDocument();
    expect(screen.queryByLabelText(/e-mail/i)).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /começar meu cadastro/i, hidden: true }));
    expect(screen.getByLabelText(/nome completo/i)).toHaveValue("Carlos Souza");
    expect(screen.getByLabelText(/e-mail/i)).toBeInTheDocument();
  });

  it("'Fazer depois' guarda que a boas-vindas já foi vista", async () => {
    render(
      <QuadroCompletarCadastro ficha={SO_ACESSO} faltando={chavesFaltando(null)} rotulos={camposFaltando(null)} primeiraVez equipeId="e2" />
    );
    await userEvent.click(screen.getAllByRole("button", { name: /fazer depois/i, hidden: true })[1]);
    expect(document.cookie).toContain("boas-vindas-e2=vista");
  });
});
