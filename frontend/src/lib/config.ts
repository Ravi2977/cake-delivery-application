/** Backend origin, e.g. http://localhost:5000 (set NEXT_PUBLIC_API_URL in .env.local). */
export const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/$/, "");

/** Base URL of the REST API. */
export const API_URL = `${API_ORIGIN}/api/v1`;

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
