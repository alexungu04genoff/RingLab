let bearer = sessionStorage.getItem("ringlab-token");
let sessionGeneration = 0;
export function setToken(token: string | null) {
  sessionGeneration++;
  bearer = token;
  if (token) sessionStorage.setItem("ringlab-token", token);
  else sessionStorage.removeItem("ringlab-token");
}
export function hasToken() {
  return !!bearer;
}
export function currentSessionGeneration() {
  return sessionGeneration;
}
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public retryAfterSeconds?: number,
    public field?: string,
  ) {
    super(status === 429 && retryAfterSeconds !== undefined
      ? `${message} Try again in ${retryAfterSeconds} seconds.` : message);
  }
}

function errorText(value: unknown) {
  return typeof value === "string" && value.trim() ? value : undefined;
}

function errorMessage(status: number, data: { message?: unknown; violations?: unknown } | null) {
  const message = errorText(data?.message);
  if (message) return message;
  if (Array.isArray(data?.violations)) {
    const messages = data.violations.map(item => errorText(item?.message)).filter(Boolean);
    if (messages.length) return messages.join(". ");
  }
  switch (status) {
    case 401: return "Please log in to continue.";
    case 403: return "You do not have permission to do that.";
    case 404: return "This page could not be found.";
    case 429: return "Too many requests.";
    default: return "Something went wrong. Please try again.";
  }
}

function retryDelay(header: string | null) {
  if (!header) return undefined;
  const seconds = /^\d+$/.test(header.trim())
    ? Number(header)
    : Math.ceil((Date.parse(header) - Date.now()) / 1000);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
}

export async function api<T>(
  path: string,
  options: RequestInit & { anonymous?: boolean; onHeaders?: (headers: Headers) => void } = {},
): Promise<T> {
  const { anonymous = false, onHeaders, ...requestOptions } = options;
  const headers = new Headers(options.headers);
  const requestGeneration = sessionGeneration;
  const requestToken = anonymous ? null : bearer;
  if (options.body) headers.set("Content-Type", "application/json");
  if (requestToken) headers.set("Authorization", `Bearer ${requestToken}`);
  const response = await fetch(`/api${path}`, { ...requestOptions, headers });
  if (!response.ok) {
    if (response.status === 401 && requestToken && requestGeneration === sessionGeneration) {
      setToken(null);
      window.dispatchEvent(new Event("ringlab-session-expired"));
    }
    const data = await response.json().catch(() => null);
    throw new ApiError(
      response.status,
      errorMessage(response.status, data),
      response.status === 429 ? retryDelay(response.headers.get("Retry-After")) : undefined,
      errorText(data?.field),
    );
  }
  onHeaders?.(response.headers);
  if (response.status === 204 || response.headers.get("content-length") === "0")
    return undefined as T;
  const text = await response.text();
  return text ? (JSON.parse(text) as T) : (undefined as T);
}
export const json = (method: string, data?: unknown): RequestInit => ({
  method,
  ...(data === undefined ? {} : { body: JSON.stringify(data) }),
});
