import { API_URL } from "./config";
import type { PageMeta } from "@/types";

/** Error thrown for every non-2xx API response. `message` is safe to show to the customer. */
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface ApiResult<T> {
  data: T;
  meta?: PageMeta & Record<string, unknown>;
}

type Query = Record<string, string | number | boolean | undefined | null>;

interface RequestOptions {
  query?: Query;
  body?: unknown;
  /** Extra headers, e.g. `X-Order-Token` for guest orders. */
  headers?: Record<string, string>;
  /** Send without the customer's auth token (public data). */
  anonymous?: boolean;
}

type TokenGetter = () => string | null;

/**
 * The single place where HTTP happens.
 * Every service in `src/services` talks to the backend through this client,
 * so base URL, auth header, JSON handling and error shape are defined once.
 */
class ApiClient {
  private getToken: TokenGetter = () => null;

  constructor(private readonly baseUrl: string) {}

  /** Registered by the auth store so requests carry the logged-in customer's token. */
  setTokenGetter(getter: TokenGetter) {
    this.getToken = getter;
  }

  private buildUrl(path: string, query?: Query) {
    const url = new URL(`${this.baseUrl}${path}`);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
    }
    return url.toString();
  }

  private async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<ApiResult<T>> {
    const headers: Record<string, string> = { Accept: "application/json", ...options.headers };
    const isForm = typeof FormData !== "undefined" && options.body instanceof FormData;
    if (options.body !== undefined && !isForm) headers["Content-Type"] = "application/json";

    const token = options.anonymous ? null : this.getToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    let response: Response;
    try {
      response = await fetch(this.buildUrl(path, options.query), {
        method,
        headers,
        body: options.body === undefined ? undefined : isForm ? (options.body as FormData) : JSON.stringify(options.body),
      });
    } catch {
      throw new ApiError("Could not reach the server. Please check your connection and try again.", 0);
    }

    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.success) {
      throw new ApiError(payload?.message || "Something went wrong. Please try again.", response.status, payload?.details);
    }
    return { data: payload.data as T, meta: payload.meta };
  }

  get<T>(path: string, options?: Omit<RequestOptions, "body">) {
    return this.request<T>("GET", path, options);
  }
  post<T>(path: string, body?: unknown, options?: Omit<RequestOptions, "body">) {
    return this.request<T>("POST", path, { ...options, body });
  }
  put<T>(path: string, body?: unknown, options?: Omit<RequestOptions, "body">) {
    return this.request<T>("PUT", path, { ...options, body });
  }
}

export const api = new ApiClient(API_URL);
