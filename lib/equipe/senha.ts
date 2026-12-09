import "server-only";
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derivar = promisify(scrypt) as (senha: string, sal: Buffer, tamanho: number) => Promise<Buffer>;
const TAMANHO = 32;

export async function protegerSenha(senha: string): Promise<string> {
  const sal = randomBytes(16);
  const chave = await derivar(senha, sal, TAMANHO);
  return `${sal.toString("hex")}:${chave.toString("hex")}`;
}

export async function conferirSenha(senha: string, guardada: string): Promise<boolean> {
  const [sal, esperada] = guardada.split(":");
  if (!sal || !esperada) return false;
  const chave = await derivar(senha, Buffer.from(sal, "hex"), TAMANHO);
  const alvo = Buffer.from(esperada, "hex");
  return alvo.length === chave.length && timingSafeEqual(chave, alvo);
}

/** Senhas que qualquer um chutaria: repetidas ou em sequência. */
export function senhaFraca(senha: string): boolean {
  return /^(\d)\1{5}$/.test(senha) || "0123456789".includes(senha) || "9876543210".includes(senha);
}

export function gerarSenha(): string {
  let senha: string;
  do {
    senha = String(randomInt(0, 1_000_000)).padStart(6, "0");
  } while (senhaFraca(senha));
  return senha;
}

export function gerarToken(): string {
  return randomBytes(32).toString("base64url");
}

export function resumirToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Compara segredos sem revelar pelo tempo de resposta quanto estava certo. */
export function mesmoSegredo(a: string, b: string): boolean {
  return timingSafeEqual(
    createHash("sha256").update(a).digest(),
    createHash("sha256").update(b).digest()
  );
}
