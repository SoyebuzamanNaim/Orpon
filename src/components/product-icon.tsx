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
  info: "M12 11v6m0-10v.01m10 5a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
  alert: "m12 3 10 18H2L12 3Zm0 6v5m0 3v.01",
  search: "m21 21-6-6m2-6a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z",
  message: "M21 11a9 9 0 0 1-9 9H4l-3 3V11a10 10 0 1 1 20 0ZM6 8h10M6 12h7",
  chart: "M3 3v18h18M7 16v-5m5 5V7m5 9V4",
  calendar: "M4 5h16v16H4V5Zm3-3v6m10-6v6M4 10h16M8 14h2m4 0h2m-8 4h2",
  chevron: "m9 5 7 7-7 7",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 8-3 9h18c0-1-3-2-3-9Zm-9 12a3 3 0 0 0 6 0",
  building: "M4 21V3h12v18M1 21h22M8 7h4M8 11h4M8 15h4m4-6h5v12M8 21v-3h4v3",
  exit: "M9 3H3v18h6m7-14 5 5-5 5m-9-5h14",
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
