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

const enderecoDaVisita = z.string().trim().min(3, "Informe o endereço.").max(300, "Endereço muito longo.");

/** Pedido de visita: sem dia e sem quem vai. */
export const pedidoSchema = z.object({
  pessoaId: z.uuid("Escolha quem será visitado."),
  endereco: enderecoDaVisita,
  observacao: texto(500),
});

const diaOuVazio = z
  .string()
  .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Escolha o dia.")
  .transform((v) => v || null);
const horaOuVazia = z
  .string()
  .refine((v) => v === "" || /^([01]\d|2[0-3]):[0-5]\d/.test(v), "Escolha o horário.")
  .transform((v) => (v ? v.slice(0, 5) : null));

/** Dia e hora vão juntos: os dois preenchidos ou os dois vazios. */
export const diaEHoraSchema = z
  .object({ data: diaOuVazio, hora: horaOuVazia })
  .refine((v) => Boolean(v.data) === Boolean(v.hora), {
    message: "Escolha o dia e o horário.",
    path: ["hora"],
  });

export const mudancaSchema = z
  .object({
    data: diaOuVazio,
    hora: horaOuVazia,
    endereco: enderecoDaVisita,
    observacao: texto(500),
    casalId: z.string().transform((v) => v || null),
  })
  .refine((v) => Boolean(v.data) === Boolean(v.hora), {
    message: "Escolha o dia e o horário.",
    path: ["hora"],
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
