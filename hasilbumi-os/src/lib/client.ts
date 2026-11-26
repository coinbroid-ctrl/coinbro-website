"use client";
import useSWR, { mutate as globalMutate } from "swr";

export class ApiError extends Error {}

export async function api<T = unknown>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { ...(init?.json !== undefined ? { "Content-Type": "application/json" } : {}), ...init?.headers },
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
  });
  if (res.status === 401 && typeof window !== "undefined" && !url.startsWith("/api/auth")) {
    window.location.href = "/masuk";
  }
  const data = res.headers.get("content-type")?.includes("json") ? await res.json() : null;
  if (!res.ok) throw new ApiError(data?.error || `Gagal (${res.status})`);
  return data as T;
}

export const fetcher = (url: string) => api(url);

export function useApi<T = unknown>(url: string | null) {
  return useSWR<T>(url, (u: string) => api<T>(u), { revalidateOnFocus: true, keepPreviousData: true });
}

/** Segarkan semua data setelah simpan/edit/hapus. */
export const refreshAll = () => globalMutate(() => true, undefined, { revalidate: true });

export const qs = (o: Record<string, string | number | null | undefined | boolean>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== null && v !== undefined && v !== "" && v !== false) p.set(k, String(v));
  const s = p.toString();
  return s ? "?" + s : "";
};

/** Kecilkan foto di HP sebelum dikirim (hemat kuota & cepat). */
export async function compressImage(file: File, max = 1600, quality = 0.82): Promise<{ blob: Blob; base64: string }> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob: Blob = await new Promise((r) => canvas.toBlob((b) => r(b!), "image/jpeg", quality));
  const base64 = await new Promise<string>((r) => {
    const fr = new FileReader();
    fr.onload = () => r(String(fr.result).split(",")[1]);
    fr.readAsDataURL(blob);
  });
  return { blob, base64 };
}

export async function uploadPhoto(blob: Blob): Promise<string> {
  const fd = new FormData();
  fd.append("file", new File([blob], "nota.jpg", { type: "image/jpeg" }));
  const r = await api<{ url: string }>("/api/upload", { method: "POST", body: fd });
  return r.url;
}
