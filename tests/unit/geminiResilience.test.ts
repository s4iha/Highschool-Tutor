import { callGemini, isRetryableGeminiStatus } from "@/features/curriculum/api/gemini-service";

describe("Gemini AI Resilience & Fallback Tests", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      GEMINI_API_KEY: "test-gemini-key",
    };
    delete process.env.GEMINI_MODEL;
    delete process.env.GEMINI_FALLBACK_MODEL;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("identifies retryable HTTP statuses correctly", () => {
    expect(isRetryableGeminiStatus(429)).toBe(true);
    expect(isRetryableGeminiStatus(500)).toBe(true);
    expect(isRetryableGeminiStatus(502)).toBe(true);
    expect(isRetryableGeminiStatus(503)).toBe(true);
    expect(isRetryableGeminiStatus(504)).toBe(true);
    expect(isRetryableGeminiStatus(400)).toBe(false);
    expect(isRetryableGeminiStatus(401)).toBe(false);
  });

  it("calls gemini-3.8-flash by default and retries transient 502 errors", async () => {
    const mockFetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 502,
        text: async () => "<html><body>502 Bad Gateway</body></html>",
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: "Recovered quiz output" }] } }],
        }),
      });

    const result = await callGemini(
      [{ parts: [{ text: "Generate quiz" }] }],
      undefined,
      undefined,
      3,
      { baseDelayMs: 0, fetchFn: mockFetch as unknown as typeof fetch }
    );

    expect(result).toBe("Recovered quiz output");
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(mockFetch.mock.calls[0][0]).toContain("gemini-3.8-flash:generateContent");
  });

  it("falls back to gemini-3.5-flash-lite when primary model exhausts 502 retries", async () => {
    const mockFetch = jest
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 502, text: async () => "502" })
      .mockResolvedValueOnce({ ok: false, status: 502, text: async () => "502" })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: "Fallback model output" }] } }],
        }),
      });

    const result = await callGemini(
      [{ parts: [{ text: "Generate quiz" }] }],
      undefined,
      undefined,
      2,
      { baseDelayMs: 0, fetchFn: mockFetch as unknown as typeof fetch }
    );

    expect(result).toBe("Fallback model output");
    expect(mockFetch).toHaveBeenCalledTimes(3);
    expect(mockFetch.mock.calls[0][0]).toContain("gemini-3.8-flash:generateContent");
    expect(mockFetch.mock.calls[2][0]).toContain("gemini-3.5-flash-lite:generateContent");
  });

  it("returns a sanitized friendly message on total outage without leaking raw HTML", async () => {
    const mockFetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 502,
      text: async () => "<html><title>502 Bad Gateway</title></html>",
    });

    await expect(
      callGemini([{ parts: [{ text: "Generate quiz" }] }], undefined, undefined, 2, {
        baseDelayMs: 0,
        fetchFn: mockFetch as unknown as typeof fetch,
      })
    ).rejects.toThrow("temporarily experiencing high traffic or upstream issues");
  });

  it("fails fast on non-retryable 400 errors without retrying", async () => {
    const mockFetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 400,
      text: async () => "Invalid request payload",
    });

    await expect(
      callGemini([{ parts: [{ text: "Bad prompt" }] }], undefined, undefined, 3, {
        baseDelayMs: 0,
        fetchFn: mockFetch as unknown as typeof fetch,
      })
    ).rejects.toThrow("Unable to process this AI request right now.");

    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});
