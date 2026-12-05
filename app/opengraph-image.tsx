import { ImageResponse } from "next/og";
import { APP_NAME } from "@/lib/config";

export const alt = `${APP_NAME} – GANO ve YANO Hesaplama`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
          background: "linear-gradient(135deg, #312e81 0%, #4f46e5 55%, #6366f1 100%)",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <svg width="96" height="96" viewBox="0 0 64 64">
            <rect width="64" height="64" rx="14" fill="#ffffff" fillOpacity="0.15" />
            <path d="M16 44 L28 32 L36 38 L48 22" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div style={{ fontSize: 88, fontWeight: 800 }}>{APP_NAME}</div>
        </div>
        <div style={{ marginTop: 32, fontSize: 52, fontWeight: 600 }}>GANO ve YANO Hesaplama</div>
        <div style={{ marginTop: 20, fontSize: 32, opacity: 0.85 }}>
          Ücretsiz, hızlı, gizli: verilerin sadece senin tarayıcında kalır.
        </div>
        <div style={{ marginTop: 56, display: "flex", gap: 20, fontSize: 30 }}>
          {["AA 4.00", "BA 3.50", "BB 3.00", "CB 2.50", "CC 2.00"].map((t) => (
            <div key={t} style={{ padding: "10px 22px", borderRadius: 999, background: "rgba(255,255,255,0.15)" }}>
              {t}
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
