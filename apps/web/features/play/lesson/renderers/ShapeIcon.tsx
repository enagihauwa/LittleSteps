import type { SVGProps } from "react";

/** The shapes the app teaches, drawn as SVG so they stay sharp and never depend on a font. */
export const SHAPE_PATHS = {
  circle: "M50 8a42 42 0 1 0 0 84a42 42 0 1 0 0-84Z",
  square: "M14 14h72v72H14Z",
  triangle: "M50 10 92 88H8Z",
  rectangle: "M6 28h88v44H6Z",
  star: "m50 6 12.9 28.7 31.1 3.3-23.2 21 6.6 30.7L50 74.4 22.6 89.7l6.6-30.7L6 38l31.1-3.3Z",
  heart: "M50 90C14 62 6 44 6 30a22 22 0 0 1 44-8 22 22 0 0 1 44 8c0 14-8 32-44 60Z",
} as const;

export type ShapeName = keyof typeof SHAPE_PATHS;

export const isShapeName = (name: string): name is ShapeName =>
  Object.prototype.hasOwnProperty.call(SHAPE_PATHS, name);

/** Each shape has its own bright colour (from the design tokens). */
export const SHAPE_FILLS: Record<ShapeName, string> = {
  circle: "var(--color-swatch-red)",
  square: "var(--color-swatch-blue)",
  triangle: "var(--color-swatch-yellow)",
  rectangle: "var(--color-swatch-green)",
  star: "var(--color-swatch-orange)",
  heart: "var(--color-sticker-pink)",
};

/**
 * A shape in its own colour with a dark outline, so it still reads clearly without colour
 * (decoration: the shape's name is always written next to it).
 */
export function ShapeIcon({
  name,
  size = 128,
  ...rest
}: { name: ShapeName; size?: number } & Omit<SVGProps<SVGSVGElement>, "name">) {
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      data-shape={name}
      {...rest}
    >
      <path
        d={SHAPE_PATHS[name]}
        style={{ fill: SHAPE_FILLS[name] }}
        stroke="currentColor"
        strokeWidth={4}
        strokeLinejoin="round"
      />
    </svg>
  );
}
