import { createTranslationKeyInputSchema } from "../schemas";
import type { TranslationKeyFormValues } from "./TranslationKeyFormFields";

export function parseTranslationKeyDraft(values: TranslationKeyFormValues) {
  return createTranslationKeyInputSchema.safeParse({
    key: values.key,
    description: values.description.trim() || null,
    categoryId: Number(values.categoryId),
  });
}
