import {
  displayNameSchema,
  emailSchema,
  passwordSchema,
  passwordWeakness,
} from "@littlesteps/shared";
import { z } from "zod";

/** The registration form: the shared field rules, plus the consent tick box. */
export const registerFormSchema = z
  .object({
    displayName: displayNameSchema,
    email: emailSchema,
    // Checked on the field itself so the message appears as soon as the field is left.
    password: passwordSchema.superRefine((value, ctx) => {
      const message = passwordWeakness(value);
      if (message) ctx.addIssue({ code: "custom", message });
    }),
    consent: z.literal(true, {
      error: "Please confirm you are the parent or guardian and agree to the policies",
    }),
  })
  // A password built from the email or name needs both fields, so it is checked on the whole form.
  .superRefine((value, ctx) => {
    const message = passwordWeakness(value.password, {
      email: value.email,
      displayName: value.displayName,
    });
    if (message) ctx.addIssue({ code: "custom", path: ["password"], message });
  });

export type RegisterFormValues = z.input<typeof registerFormSchema>;
