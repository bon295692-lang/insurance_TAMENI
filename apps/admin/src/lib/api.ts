export const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string
  ) {
    super(message);
  }
}

type ApiFetchOptions = RequestInit & { csrfToken?: string };

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const { csrfToken, headers, ...rest } = options;
  const nextHeaders = new Headers(headers);
  if (rest.body && !(rest.body instanceof FormData) && !nextHeaders.has("content-type")) {
    nextHeaders.set("content-type", "application/json");
  }
  if (csrfToken) nextHeaders.set("x-csrf-token", csrfToken);

  const response = await fetch(`${API_URL}/api/v1${path}`, {
    ...rest,
    credentials: "include",
    headers: nextHeaders
  });

  const data = (await response.json().catch(() => null)) as
    | { error?: { message?: string; code?: string } }
    | T
    | null;

  if (!response.ok) {
    const error = (data as { error?: { message?: string; code?: string } } | null)?.error;
    throw new ApiError(error?.message ?? "تعذر تنفيذ الطلب", response.status, error?.code);
  }
  return data as T;
}
