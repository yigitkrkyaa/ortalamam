import { ImageResponse } from "next/og";

/** PWA ve Apple simgeleri için ortak, yazı içermeyen logo görseli. */
export function renderIcon(size: number) {
  const stroke = Math.round(size * 0.08);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#4f46e5",
        }}
      >
        <svg width={size * 0.7} height={size * 0.7} viewBox="0 0 64 64">
          <path
            d="M10 46 L26 30 L36 38 L54 18"
            fill="none"
            stroke="#ffffff"
            strokeWidth={(stroke / size) * 64 * 1.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
