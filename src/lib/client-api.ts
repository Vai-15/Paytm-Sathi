export async function requestJson<T>(path: string, data?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, data === undefined ? { signal } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data), signal });
  const value = await response.json();
  if (!response.ok) throw new Error(value.error || "Could not load this section.");
  return value as T;
}
