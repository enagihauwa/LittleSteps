/**
 * Finds raw colour literals (hex codes and colour functions) in source text. Used by the design
 * tests to enforce that raw colours live only in styles/tokens.css.
 */
const HEX = /#[0-9a-fA-F]{3,8}\b/g;
const COLOUR_FUNCTION = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color-mix)\(/g;

export function findHardcodedColours(source: string): string[] {
  return [...(source.match(HEX) ?? []), ...(source.match(COLOUR_FUNCTION) ?? [])];
}
