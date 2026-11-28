export type UserRole =
  | "resident"
  | "healthcare_worker"
  | "asha_worker"
  | "doctor"
  | "teacher"
  | "emergency_responder"
  | "village_administrator"
  | "super_admin";

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  village_id?: string | null;
  household_id?: string | null;
}

export interface AuthResponse {
  success: boolean;
  access_token: string;
  token_type: "bearer";
  user: UserProfile;
}

export interface ResidentProfile {
  id: string;
  household_id: string;
  village_id: string;
  first_name: string;
  last_name: string | null;
  gender: string;
  date_of_birth: string | null;
  age: number | null;
  blood_group: string | null;
  phone_number: string | null;
  is_active: boolean;
}

export interface Page<T> {
  items: T[];
  total: number;
  skip: number;
  limit: number;
}

export interface HealthScreening {
  id: string;
  resident_id: string;
  screening_status: "pending" | "completed" | "high_risk" | "referral" | "escalated";
  risk_level: "low" | "moderate" | "high" | "critical";
  temperature: number | null;
  blood_pressure_systolic: number | null;
  blood_pressure_diastolic: number | null;
  heart_rate: number | null;
  oxygen_saturation: number | null;
  weight: number | null;
  height: number | null;
  bmi: number | null;
  symptoms_reported: string | null;
  diagnosis_notes: string | null;
  referred_to: string | null;
  screened_by: string | null;
  screened_at: string;
}

export interface CreateHealthScreening {
  resident_id: string;
  screening_status: HealthScreening["screening_status"];
  risk_level: HealthScreening["risk_level"];
  temperature?: number;
  blood_pressure_systolic?: number;
  blood_pressure_diastolic?: number;
  heart_rate?: number;
  oxygen_saturation?: number;
  weight?: number;
  height?: number;
  symptoms_reported?: string;
  diagnosis_notes?: string;
  referred_to?: string;
}

export interface HealthStats {
  residents: number;
  screenings: number;
  high_risk: number;
  pending_follow_up: number;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "/api/v1";
const TOKEN_KEY = "gramsakhi_access_token";

export function getAccessToken(): string | null {
  return typeof window === "undefined"
    ? null
    : window.sessionStorage.getItem(TOKEN_KEY);
}

export function setAccessToken(token: string): void {
  window.sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearAccessToken(): void {
  if (typeof window !== "undefined") {
    window.sessionStorage.removeItem(TOKEN_KEY);
  }
}

export async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  const token = getAccessToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  headers.set("Accept", "application/json");

  let response: Response;
  let body: string;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
    body = await response.text();
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new ApiError(
      "The service could not be reached. Check your connection and try again.",
      0,
    );
  }

  if (!response.ok) {
    // A 401 without a token is a failed sign-in, not an expired session.
    if (response.status === 401 && token && typeof window !== "undefined") {
      clearAccessToken();
      window.dispatchEvent(new Event("auth-error"));
    }

    // Never show raw HTML or stack traces from a gateway or server failure.
    let message =
      response.status >= 500
        ? "The service had a problem. Please try again shortly."
        : `Request failed (${response.status})`;
    if (body) {
      try {
        const errorBody: unknown = JSON.parse(body);
        if (
          typeof errorBody === "object" &&
          errorBody !== null &&
          "detail" in errorBody
        ) {
          const detail = errorBody.detail;
          message =
            typeof detail === "string"
              ? detail
              : Array.isArray(detail)
                ? detail
                    .map((item) =>
                      typeof item === "object" && item !== null && "msg" in item
                        ? String(item.msg)
                        : String(item),
                    )
                    .join(", ")
                : message;
        }
      } catch {
        // Not JSON: keep the safe default message.
      }
    }
    throw new ApiError(message, response.status);
  }

  if (response.status === 204 || body.length === 0) {
    return undefined as T;
  }

  try {
    return JSON.parse(body) as T;
  } catch {
    throw new ApiError("The service returned an unreadable response.", response.status);
  }
}

function queryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined) search.set(key, String(value));
  });
  const encoded = search.toString();
  return encoded ? `?${encoded}` : "";
}

export const api = {
  auth: {
    login(email: string, password: string) {
      return request<AuthResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
    },
    register(data: {
      email: string;
      full_name: string;
      phone_number?: string;
      role: "resident";
      password: string;
    }) {
      return request<UserProfile>("/auth/register", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
    me() {
      return request<UserProfile>("/auth/me");
    },
    logout() {
      clearAccessToken();
    },
  },
  health: {
    residents(params: {
      village_id?: string;
      search?: string;
      skip?: number;
      limit?: number;
    } = {}) {
      return request<Page<ResidentProfile>>(`/residents/${queryString(params)}`);
    },
    screenings(params: {
      resident_id?: string;
      skip?: number;
      limit?: number;
    } = {}) {
      return request<Page<HealthScreening>>(
        `/health/screenings${queryString(params)}`,
      );
    },
    createScreening(data: CreateHealthScreening) {
      return request<HealthScreening>("/health/screening", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
    villageStats(villageId: string) {
      return request<HealthStats>(`/health/village/${villageId}/stats`);
    },
  },
};
