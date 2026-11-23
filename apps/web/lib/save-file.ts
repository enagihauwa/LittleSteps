/** Today as "2026-11-23", for file names. */
export function today(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** A name safe to use inside a file name: letters and digits, words joined by dashes. */
export function fileSafe(text: string): string {
  const slug = text
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  return slug || "child";
}

/**
 * Saves JSON on the parent's device as a file, without sending it anywhere: the browser makes a
 * temporary local address (`blob:`) for the text and clicks a download link to it.
 */
export function saveJson(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Give the browser a moment to start the download before the address is released.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
