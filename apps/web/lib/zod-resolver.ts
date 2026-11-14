import { type FieldErrors, type FieldValues, get, type Resolver, set } from "react-hook-form";
import type { z } from "zod";

/**
 * Connects a zod schema to react-hook-form without an extra dependency. On success the form
 * receives the schema's OUTPUT (so transforms such as trim and lower-case apply); on failure each
 * field gets the FIRST message for that field, keyed by its (dotted) path. Messages come from the
 * schema, so write them for people ("Enter a nickname"), not for developers.
 */
export function zodResolver<S extends z.ZodType>(
  schema: S,
): Resolver<z.input<S> & FieldValues, unknown, z.output<S>> {
  return async (values) => {
    const result = await schema.safeParseAsync(values);
    if (result.success) {
      return { values: result.data, errors: {} };
    }

    const errors: Record<string, unknown> = {};
    for (const issue of result.error.issues) {
      const key = issue.path.length > 0 ? issue.path.join(".") : "root";
      if (get(errors, key) === undefined) {
        set(errors, key, { type: issue.code, message: issue.message });
      }
    }
    return { values: {}, errors: errors as FieldErrors<z.input<S> & FieldValues> };
  };
}
