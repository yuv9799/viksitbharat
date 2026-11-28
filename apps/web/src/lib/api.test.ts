import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, api, request } from "./api";

const fetchMock = vi.fn<typeof fetch>();

describe("central API client", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends JSON requests and parses the typed response", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ id: "screening-1" }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const result = await request<{ id: string }>("/health/screening", {
      method: "POST",
      body: JSON.stringify({ resident_id: "resident-1" }),
    });

    expect(result.id).toBe("screening-1");
    const requestOptions = fetchMock.mock.calls[0]?.[1];
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "/api/v1/health/screening",
    );
    expect(requestOptions?.method).toBe("POST");
    const headers = new Headers(requestOptions?.headers);
    expect(headers.get("Accept")).toBe("application/json");
    expect(headers.get("Content-Type")).toBe("application/json");
  });

  it("surfaces API validation errors with their HTTP status", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ detail: "Resident not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await expect(request("/health/screening")).rejects.toMatchObject({
      message: "Resident not found",
      status: 404,
    } satisfies Partial<ApiError>);
  });

  it("sends credentials in the login request body, not the URL", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          access_token: "test-token",
          token_type: "bearer",
          user: {
            id: "user-1",
            email: "worker@example.test",
            full_name: "Health Worker",
            role: "healthcare_worker",
          },
        }),
        { status: 200 },
      ),
    );

    await api.auth.login("worker@example.test", "secret-password");

    const [url, options] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/api/v1/auth/login");
    expect(options?.body).toBe(
      JSON.stringify({
        email: "worker@example.test",
        password: "secret-password",
      }),
    );
  });

  it("turns network failures into a readable ApiError", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));

    await expect(request("/water/devices")).rejects.toMatchObject({ status: 0 });
  });

  it("does not show HTML from a server failure", async () => {
    fetchMock.mockResolvedValue(new Response("<html>boom</html>", { status: 502 }));

    await expect(request("/water/devices")).rejects.toMatchObject({
      message: "The service had a problem. Please try again shortly.",
      status: 502,
    });
  });
});
