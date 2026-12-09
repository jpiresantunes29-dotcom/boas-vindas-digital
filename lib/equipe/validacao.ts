import { z } from "zod";
import {
  celularSchema,
  cepSchema,
  dataNascimentoSchema,
  normalizarCelular,
} from "@/lib/validacao/visitanteSchema";

const texto = (maximo: number) =>
  z
    .string()
    .trim()
    .max(maximo, "Texto muito longo.")
    .transform((v) => v || null);

/** "" vira nulo antes de validar, para a mensagem de erro continuar a do campo. */
const ouVazio = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === "" ? null : v), schema.nullable());

/** Campos de uma ficha, usados pelo cadastro de membro e pela equipe. */
export const pessoaSchema = z.object({
  nome: z.string().trim().min(2, "Informe o nome completo.").max(120, "Nome muito longo."),
  celular: ouVazio(celularSchema).transform((v) => v ?? ""),
  data_nascimento: ouVazio(dataNascimentoSchema),
  sexo: ouVazio(z.enum(["masculino", "feminino"])),
  cep: cepSchema.transform((v) => v || null),
  endereco: texto(200),
  numero: texto(20),
  complemento: texto(120),
  bairro: texto(120),
  cidade: texto(120),
});

export const visitaSchema = z.object({
  pessoaId: z.uuid("Escolha quem será visitado."),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Escolha o dia."),
  hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d/, "Escolha o horário."),
  endereco: z.string().trim().min(3, "Informe o endereço.").max(300, "Endereço muito longo."),
  observacao: texto(500),
  equipe: z.array(z.uuid()).min(1, "Escolha pelo menos uma pessoa para ir."),
});

export const senhaSchema = z.string().regex(/^\d{6}$/, "A senha tem 6 números.");

export const celularDeAcesso = z.string().transform(normalizarCelular);

/** Primeira mensagem de erro de cada campo. */
export function errosPorCampo(erro: z.ZodError): Record<string, string> {
  const campos: Record<string, string> = {};
  for (const problema of erro.issues) {
    const campo = String(problema.path[0] ?? "formulario");
    campos[campo] ??= problema.message;
  }
  return campos;
}

/** Os campos de um FormData como texto ("" quando ausentes). */
export function lerFormulario<T extends string>(formulario: FormData, campos: readonly T[]) {
  return Object.fromEntries(
    campos.map((campo) => [campo, String(formulario.get(campo) ?? "")])
  ) as Record<T, string>;
}

export const CAMPOS_PESSOA = [
  "nome",
  "celular",
  "data_nascimento",
  "sexo",
  "cep",
  "endereco",
  "numero",
  "complemento",
  "bairro",
  "cidade",
] as const;
