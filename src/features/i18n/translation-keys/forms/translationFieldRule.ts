import type { ZodType } from "zod";

export function translationFieldRule(schema: ZodType) {
  return {
    validate(value: unknown) {
      const result = schema.safeParse(value);
      return result.success || result.error.issues[0]?.message || "Invalid value.";
    },
  };
}
