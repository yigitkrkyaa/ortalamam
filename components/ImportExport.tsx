"use client";

import { compressToEncodedURIComponent } from "lz-string";
import { useId, useRef, useState } from "react";
import type { AppData } from "@/lib/schemas";
import { parseAppData, serializeForExport } from "@/lib/storage";
import ConfirmDialog from "./ConfirmDialog";

export const SHARE_HASH_PREFIX = "#veri=";

export interface ImportExportProps {
  data: AppData;
  disabled: boolean;
  onImport: (data: AppData) => void;
  onClearAll: () => void;
  onNotice: (message: string, tone?: "info" | "error") => void;
}

export default function ImportExport({ data, disabled, onImport, onClearAll, onNotice }: ImportExportProps) {
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<AppData | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);

  const exportJson = () => {
    const blob = new Blob([serializeForExport(data)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ortalamam-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 2_000_000) {
      onNotice("Dosya çok büyük (en fazla 2 MB).", "error");
      return;
    }
    const text = await file.text();
    const result = parseAppData(text);
    if (result.kind === "ok") setPending(result.data);
    else onNotice(`Dosya içe aktarılamadı: ${result.kind === "error" ? result.message : "dosya boş"}.`, "error");
    if (fileRef.current) fileRef.current.value = "";
  };

  const createShareLink = async () => {
    const compressed = compressToEncodedURIComponent(JSON.stringify(data));
    const url = `${window.location.origin}${window.location.pathname}${SHARE_HASH_PREFIX}${compressed}`;
    setShareUrl(url);
    try {
      await navigator.clipboard.writeText(url);
      onNotice("Paylaşım linki panoya kopyalandı.");
    } catch {
      onNotice("Link oluşturuldu; aşağıdan kopyalayabilirsin.");
    }
  };

  return (
    <section className="card p-4 print:hidden" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="text-base font-semibold">
        Veriler
      </h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Verilerin sadece bu tarayıcıda saklanır, hiçbir sunucuya gönderilmez.
        {disabled && " Simülasyon modunda içe aktarma ve silme kapalıdır."}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn" onClick={exportJson}>
          Dışa aktar (JSON)
        </button>
        <button type="button" className="btn" disabled={disabled} onClick={() => fileRef.current?.click()}>
          İçe aktar (JSON)
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
        <button type="button" className="btn" onClick={() => void createShareLink()}>
          Paylaşım linki
        </button>
        <button type="button" className="btn" onClick={() => window.print()}>
          Yazdır / PDF
        </button>
        <button type="button" className="btn btn-danger" disabled={disabled} onClick={() => setConfirmClear(true)}>
          Tümünü sil
        </button>
      </div>
      {shareUrl && (
        <div className="mt-3">
          <label htmlFor={`${id}-share`} className="mb-1 block text-sm font-medium">
            Paylaşım linki
          </label>
          <input
            id={`${id}-share`}
            className="field font-mono text-xs"
            readOnly
            value={shareUrl}
            onFocus={(e) => e.currentTarget.select()}
          />
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Veri linkin içinde (# sonrasında) taşınır ve sunucuya gönderilmez. Linki açan kişi notlarını görebilir.
          </p>
        </div>
      )}

      <ConfirmDialog
        open={pending !== null}
        title="Veriyi içe aktar?"
        confirmLabel="İçe aktar"
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (pending) onImport(pending);
          setPending(null);
        }}
      >
        Dosyada {pending?.semesters.length ?? 0} dönem ve{" "}
        {pending?.semesters.reduce((s, x) => s + x.courses.length, 0) ?? 0} ders var. Mevcut verilerinin üzerine yazılacak.
        İstersen önce dışa aktararak yedek al.
      </ConfirmDialog>
      <ConfirmDialog
        open={confirmClear}
        title="Tüm veriler silinsin mi?"
        confirmLabel="Evet, tümünü sil"
        danger
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          setConfirmClear(false);
          onClearAll();
        }}
      >
        Tüm dönemler, dersler ve ayarlar bu tarayıcıdan silinecek. Bu işlem geri alınamaz.
      </ConfirmDialog>
    </section>
  );
}
