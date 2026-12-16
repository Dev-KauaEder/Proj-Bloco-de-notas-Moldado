import { z } from "zod";
const trimText = (max) =>
  z.string().trim().min(1, "Campo obrigatório.").max(max);
export const name = trimText(100).refine(
  (s) => !s.includes("@"),
  "O nome de usuário não pode conter @.",
);
export const email = z
  .string()
  .trim()
  .email("E-mail inválido.")
  .max(255)
  .transform((s) => s.toLowerCase());
export const password = z
  .string()
  .min(6, "A senha precisa ter pelo menos 6 caracteres.")
  .max(72, "A senha deve ter no máximo 72 bytes UTF-8.")
  .refine(
    (s) => new TextEncoder().encode(s).length <= 72,
    "A senha deve ter no máximo 72 bytes UTF-8.",
  );
export const themePreference = z.enum(["light", "dark", "system"]);
export const title = trimText(180);
export const content = trimText(100000);
export const optionalDescription = z.string().max(100000);
export const numericId = z.number().int().positive();
export const boolParam = z
  .enum(["true", "false"])
  .transform((s) => s === "true");
export const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use o formato AAAA-MM-DD.")
  .refine((s) => {
    const d = new Date(`${s}T12:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }, "Data inválida.");
export const weekDate = date.refine(
  (s) => new Date(`${s}T12:00:00Z`).getUTCDay() === 1,
  "A semana deve começar em uma segunda-feira.",
);
export const pageFilter = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export const pageResponse = (rows, total, page, limit) => ({
  data: rows,
  pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
});
export const safePatch = (shape) =>
  z
    .object(shape)
    .strict()
    .refine(
      (obj) => Object.keys(obj).length > 0,
      "Informe pelo menos um campo.",
    );
