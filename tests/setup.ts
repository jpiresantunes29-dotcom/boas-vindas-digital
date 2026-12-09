import "@testing-library/jest-dom/vitest";
import { beforeEach } from "vitest";

// O formulário guarda rascunho na aba: cada teste começa com a aba limpa.
beforeEach(() => {
  if (typeof window !== "undefined") window.sessionStorage.clear();
});
