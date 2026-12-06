import Link from "next/link";
import { APP_NAME } from "@/lib/config";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">404</p>
      <h1 className="text-2xl font-bold tracking-tight">Sayfa bulunamadı</h1>
      <p className="text-slate-600 dark:text-slate-300">Aradığın sayfa taşınmış ya da hiç var olmamış olabilir.</p>
      <Link href="/" className="btn btn-primary">
        {APP_NAME} ana sayfasına dön
      </Link>
    </main>
  );
}
