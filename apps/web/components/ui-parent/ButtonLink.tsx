import Link from "next/link";
import type { ComponentPropsWithoutRef } from "react";

import { BUTTON_VARIANTS, type ButtonVariant } from "./Button";

/**
 * A real link that looks like a Button: use it for navigation (it goes somewhere), and
 * <Button> for actions (it does something). Same variants and 44 px minimum height.
 */
export function ButtonLink({
  variant = "primary",
  className = "",
  ...rest
}: Omit<ComponentPropsWithoutRef<typeof Link>, "className"> & {
  variant?: ButtonVariant;
  className?: string;
}) {
  const classes = [
    "inline-flex min-h-touch-parent items-center justify-center gap-2 rounded-control px-4 py-2",
    "text-ui-base font-semibold",
    BUTTON_VARIANTS[variant],
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return <Link className={classes} {...rest} />;
}
