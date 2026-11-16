"use client";

import { useActiveChild } from "./ActiveChildProvider";
import { Avatar } from "./Avatar";

/** Stand-in for the child home (TKT-042): greets the active child. */
export function ChildHomePlaceholder() {
  const child = useActiveChild();
  return (
    <>
      <Avatar avatarKey={child.avatarKey} size={120} />
      <h1 className="font-heading text-kid-heading font-bold">Hi, {child.nickname}!</h1>
      <p className="text-kid-body">Games are coming soon.</p>
    </>
  );
}
