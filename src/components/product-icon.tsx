import type { CSSProperties } from "react";

const paths = {
  food: "M6 21h12l2-12H4l2 12ZM8 9C3 5 7 1 11 6m1 3c-1-5 4-8 6-5 1 2-1 4-3 5M9 13v4m6-4v4",
  items: "M3 8h18v13H3V8Zm-1-5h20v5H2V3Zm10 0v18m-4-8h8",
  partners:
    "M9 11 5 7l-4 4 7 8a3 3 0 0 0 4 0l7-7m-4-5 4-3 4 5-4 4-6-6-4 4a2 2 0 0 1-3-3l4-4h5l3 3",
  volunteer:
    "M3 17V7h11v10H3Zm11-7h4l3 4v3h-7m-7 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm16 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM3 11h6",
  need: "M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  check: "m5 12 4 4L19 6",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  clock: "M12 7v5l3 2m7-2a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
  shield: "m12 2 9 4v6c0 6-9 10-9 10S3 18 3 12V6l9-4Zm-4 10 3 3 5-6",
  account:
    "M20 22v-3a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v3M17 6a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z",
} as const;

export type ProductIconName = keyof typeof paths;
export function ProductIcon({
  name,
  size = 24,
  style,
}: {
  name: ProductIconName;
  size?: number;
  style?: CSSProperties;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={style}
    >
      <path d={paths[name]} />
    </svg>
  );
}
