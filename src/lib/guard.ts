import { z } from "zod";

const buckets = new Map<string, { count: number; expires: number }>();
export const sanitize = (text: string) => text.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 500);
export const audit = (event: Record<string, unknown>) => console.info(JSON.stringify({ ...event, timestamp: new Date().toISOString() }));
export const error = (message: string, status: number) => Response.json({ error: message }, { status });

export function rateLimit(request: Request, name: string, max = 20) {
  const now = Date.now();
  if (buckets.size >= 5000) {
    for (const [key, entry] of buckets) if (entry.expires <= now) buckets.delete(key);
  }
  const ip = process.env.VERCEL ? request.headers.get("x-vercel-forwarded-for") ?? "unknown" : "local";
  const key = `${name}:${ip}`;
  const entry = buckets.get(key);
  if (entry && entry.expires > now) {
    entry.count++;
    return entry.count <= max;
  }
  if (buckets.size >= 5000 && !entry) return false;
  buckets.set(key, { count: 1, expires: now + 60_000 });
  return true;
}

export async function body<T>(request: Request, schema: z.ZodType<T>) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return null;
  const origin = request.headers.get("origin");
  try {
    const url = new URL(request.url);
    const host = request.headers.get("host") ?? url.host;
    const protocol = process.env.VERCEL ? "https:" : url.protocol;
    if (origin && origin !== new URL(`${protocol}//${host}`).origin) return null;
    const reader = request.body?.getReader();
    if (!reader) return null;
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let content = "";
    let bytes = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > 16_384) {
          await reader.cancel();
          return null;
        }
        content += decoder.decode(value, { stream: true });
      }
      content += decoder.decode();
    } finally {
      reader.releaseLock();
    }
    const result = schema.safeParse(JSON.parse(content));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function query(request: Request, keys: string[]) {
  const params = new URL(request.url).searchParams;
  const entries = [...params.entries()];
  return entries.every(([key]) => keys.includes(key)) && new Set(entries.map(([key]) => key)).size === entries.length ? Object.fromEntries(entries) : null;
}
