"use client";

import { type FieldValues, useForm, type UseFormProps, type UseFormReturn } from "react-hook-form";
import type { z } from "zod";

import { zodResolver } from "@/lib/zod-resolver";

/**
 * A form validated by a zod schema (use the shared schemas from @littlesteps/shared where one
 * exists, so the browser and the API enforce the same rules).
 *
 *  - Errors appear when a field is left ("onTouched") and re-check as you type afterwards.
 *  - On a failed submit the first invalid field receives focus, so keyboard and screen-reader
 *    users land on the problem.
 *  - \`handleSubmit\` receives the schema's output (trimmed, normalised values).
 */
export function useZodForm<S extends z.ZodObject>(
  schema: S,
  options: Omit<UseFormProps<z.input<S> & FieldValues, unknown, z.output<S>>, "resolver"> = {},
): UseFormReturn<z.input<S> & FieldValues, unknown, z.output<S>> {
  return useForm<z.input<S> & FieldValues, unknown, z.output<S>>({
    mode: "onTouched",
    shouldFocusError: true,
    ...options,
    resolver: zodResolver(schema),
  });
}
