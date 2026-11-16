import type { Response as SuperResponse } from "supertest";

export interface ParsedCookie {
  value: string;
  attributes: string[];
  raw: string;
}

/** Reads the Set-Cookie headers of a response into name -> cookie. */
export function cookiesOf(res: SuperResponse): Record<string, ParsedCookie> {
  const headers = (res.headers["set-cookie"] as unknown as string[] | undefined) ?? [];
  const result: Record<string, ParsedCookie> = {};
  for (const raw of headers) {
    const [pair = "", ...attributes] = raw.split(";").map((part) => part.trim());
    const eq = pair.indexOf("=");
    result[pair.slice(0, eq)] = { value: pair.slice(eq + 1), attributes, raw };
  }
  return result;
}

export const hasAttribute = (cookie: ParsedCookie | undefined, name: string) =>
  cookie?.attributes.some((a) => a.toLowerCase() === name.toLowerCase()) ?? false;
export const attribute = (cookie: ParsedCookie | undefined, name: string) =>
  cookie?.attributes
    .find((a) => a.toLowerCase().startsWith(`${name.toLowerCase()}=`))
    ?.split("=")[1];
export const isCleared = (cookie: ParsedCookie | undefined) =>
  !!cookie && cookie.value === "" && /expires=thu, 01 jan 1970/i.test(cookie.raw);
