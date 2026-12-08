import { z } from "zod";

export const registrationFields = ["studentNumber", "studentName"] as const;
export const registrationInput = z.strictObject({
  studentNumber: z.string().trim().min(1).max(32).regex(/^[\p{L}\p{N}-]+$/u),
  studentName: z.string().trim().min(1).max(80).regex(/^[^\p{Cc}\p{Cs}]+$/u),
});

export const databaseDecision = z.enum([
  "created", "already_registered", "number_conflict", "not_open", "closed", "full",
  "lecture_unavailable",
]);

export const registrationResponse = z.object({
  code: z.union([databaseDecision, z.enum(["invalid_input", "unavailable"])]),
  fields: z.array(z.enum(registrationFields)).optional(),
});

export const registrationStatus = {
  created: 201,
  already_registered: 200,
  number_conflict: 409,
  not_open: 409,
  closed: 409,
  full: 409,
  lecture_unavailable: 503,
} as const satisfies Record<z.infer<typeof databaseDecision>, number>;

export type RegistrationCode = z.infer<typeof registrationResponse>["code"];
export type RegistrationField = (typeof registrationFields)[number];
