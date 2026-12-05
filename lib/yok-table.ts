/**
 * YÖK'ün "4'lük sistemdeki notların 100'lük sistemdeki karşılıkları" tablosuna dayalı dönüşüm.
 *
 * Tablodaki bilinen referans noktaları doğrusal bir ilişkiye uyar:
 *   2.00 → 53.33, 2.50 → 65.00, 3.00 → 76.66, 3.50 → 88.33, 4.00 → 100.00
 * (her 0.01 puan ≈ 0.2333 puan). Resmi tablo çevrimiçi doğrulanamadığından
 * sonuç arayüzde "yaklaşık" olarak etiketlenir. Ayrıntı: README › YÖK dönüşüm tablosu.
 */
export const YOK_TABLE_IS_APPROXIMATE = true;

export const YOK_REFERENCE_POINTS: ReadonlyArray<readonly [number, number]> = [
  [2.0, 53.33],
  [2.5, 65.0],
  [3.0, 76.66],
  [3.5, 88.33],
  [4.0, 100.0],
] as const;

const SLOPE = 70 / 3;
const INTERCEPT = 20 / 3;

/** 4'lük not → 100'lük karşılık (2 basamak). Aralık dışı veya null için null. */
export function toHundredScale(gpa4: number | null): number | null {
  if (gpa4 === null || !Number.isFinite(gpa4) || gpa4 < 0 || gpa4 > 4) return null;
  const rounded4 = Math.round(gpa4 * 100) / 100;
  const value = SLOPE * rounded4 + INTERCEPT;
  return Math.floor(value * 100 + 1e-6) / 100;
}
