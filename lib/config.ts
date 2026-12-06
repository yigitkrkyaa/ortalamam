export const APP_NAME = "Ortalamam";
export const APP_TITLE = `${APP_NAME} – GANO ve YANO Hesaplama`;
export const APP_DESCRIPTION =
  "Üniversite öğrencileri için ücretsiz GANO ve YANO hesaplama aracı. Verilerin sadece senin tarayıcında saklanır.";

export const STORAGE_KEY = "ortalamam-data";
export const BACKUP_KEY = "ortalamam-backup";
export const THEME_KEY = "ortalamam-theme";
export const EXAM_KEY = "ortalamam-exam";

export function getSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}
