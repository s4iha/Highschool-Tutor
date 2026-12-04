import {
  callGemini,
  extractJsonPayload,
  isRetryableGeminiStatus,
} from "@/features/curriculum/api/gemini-service";

describe("Gemini AI Resilience & Fallback Tests", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      GEMINI_API_KEY: "test-gemini-key",
    };
    delete process.env.GEMINI_MODEL;
    delete process.env.GEMINI_INTERACTIVE_MODEL;
    delete process.env.GEMINI_BATCH_MODEL;
    delete process.env.GEMINI_FALLBACK_MODEL;
    delete process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_FALLBACK_MODEL;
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

  it("routes default interactive tier to gemini-3.5-flash-lite and retries transient 502 errors", async () => {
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
          candidates: [{ content: { parts: [{ text: "Recovered interactive output" }] } }],
        }),
      });

    const result = await callGemini(
      [{ parts: [{ text: "Help me solve x + 2 = 5" }] }],
      undefined,
      undefined,
      3,
      { baseDelayMs: 0, fetchFn: mockFetch as unknown as typeof fetch }
    );

    expect(result).toBe("Recovered interactive output");
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(mockFetch.mock.calls[0][0]).toContain("gemini-3.5-flash-lite:generateContent");
  });

  it("falls back to gemini-3.6-flash when interactive primary exhausts 502/503 retries", async () => {
    const mockFetch = jest
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503, text: async () => "503" })
      .mockResolvedValueOnce({ ok: false, status: 503, text: async () => "503" })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: "Interactive fallback output" }] } }],
        }),
      });

    const result = await callGemini(
      [{ parts: [{ text: "Generate quiz" }] }],
      undefined,
      undefined,
      2,
      { tier: "interactive", baseDelayMs: 0, fetchFn: mockFetch as unknown as typeof fetch }
    );

    expect(result).toBe("Interactive fallback output");
    expect(mockFetch).toHaveBeenCalledTimes(3);
    expect(mockFetch.mock.calls[0][0]).toContain("gemini-3.5-flash-lite:generateContent");
    expect(mockFetch.mock.calls[2][0]).toContain("gemini-3.6-flash:generateContent");
  });

  it("routes batch tier to gemini-3.6-flash primary and falls back to gemini-3.5-flash-lite", async () => {
    const mockFetch = jest
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503, text: async () => "503" })
      .mockResolvedValueOnce({ ok: false, status: 503, text: async () => "503" })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: "{\"ok\":true}" }] } }],
        }),
      });

    const timeoutSpy = jest.spyOn(AbortSignal, "timeout");
    const result = await callGemini(
      [{ parts: [{ text: "Pre-generate lesson" }] }],
      undefined,
      { type: "OBJECT", properties: { ok: { type: "BOOLEAN" } } },
      2,
      { tier: "batch", baseDelayMs: 0, fetchFn: mockFetch as unknown as typeof fetch }
    );

    expect(result).toBe("{\"ok\":true}");
    expect(mockFetch.mock.calls[0][0]).toContain("gemini-3.6-flash:generateContent");
    expect(mockFetch.mock.calls[2][0]).toContain("gemini-3.5-flash-lite:generateContent");
    expect(timeoutSpy).toHaveBeenCalledWith(90_000);
    timeoutSpy.mockRestore();
  });

  it("respects GEMINI_INTERACTIVE_MODEL, GEMINI_BATCH_MODEL, GEMINI_MODEL, and GEMINI_FALLBACK_MODEL env overrides", async () => {
    process.env.GEMINI_INTERACTIVE_MODEL = "gemini-custom-lite";
    process.env.GEMINI_BATCH_MODEL = "gemini-custom-pro";
    process.env.GEMINI_FALLBACK_MODEL = "gemini-custom-fallback";

    const mockFetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: "OK" }] } }],
      }),
    });

    await callGemini([{ parts: [{ text: "Hi" }] }], undefined, undefined, 1, {
      tier: "interactive",
      baseDelayMs: 0,
      fetchFn: mockFetch as unknown as typeof fetch,
    });
    expect(mockFetch.mock.calls[0][0]).toContain("gemini-custom-lite:generateContent");

    await callGemini([{ parts: [{ text: "Hi" }] }], undefined, undefined, 1, {
      tier: "batch",
      baseDelayMs: 0,
      fetchFn: mockFetch as unknown as typeof fetch,
    });
    expect(mockFetch.mock.calls[1][0]).toContain("gemini-custom-pro:generateContent");
  });

  it("invokes OpenRouter tertiary fallback (baidu/ernie-5.5-flash-preview) when both Gemini tiers fail and OPENROUTER_API_KEY is set", async () => {
    process.env.OPENROUTER_API_KEY = "or-test-key";

    const mockFetch = jest
      .fn()
      // Primary Gemini fails twice
      .mockResolvedValueOnce({ ok: false, status: 503, text: async () => "503" })
      .mockResolvedValueOnce({ ok: false, status: 503, text: async () => "503" })
      // Fallback Gemini fails twice
      .mockResolvedValueOnce({ ok: false, status: 503, text: async () => "503" })
      .mockResolvedValueOnce({ ok: false, status: 503, text: async () => "503" })
      // OpenRouter tertiary succeeds
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{ message: { role: "assistant", content: "{\"title\":\"Sets\",\"summary\":\"S\",\"content\":\"C\",\"keyTakeaways\":[]}" } }],
        }),
      });

    const result = await callGemini(
      [{ role: "user", parts: [{ text: "Generate lesson JSON" }] }],
      "You output JSON.",
      { type: "OBJECT", properties: { title: { type: "STRING" } } },
      2,
      { tier: "interactive", baseDelayMs: 0, fetchFn: mockFetch as unknown as typeof fetch }
    );

    expect(result).toContain("\"title\":\"Sets\"");
    expect(mockFetch).toHaveBeenCalledTimes(5);
    const orCall = mockFetch.mock.calls[4];
    expect(orCall[0]).toBe("https://openrouter.ai/api/v1/chat/completions");
    const init = orCall[1] as RequestInit;
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer or-test-key");
    const parsedBody = JSON.parse(init.body as string);
    expect(parsedBody.model).toBe("baidu/ernie-5.5-flash-preview");
    expect(parsedBody.response_format).toEqual({ type: "json_object" });
    expect(parsedBody.messages[0].content).toContain("JSON");
  });

  it("omits OpenRouter response_format on ARRAY schemas and respects OPENROUTER_FALLBACK_MODEL", async () => {
    process.env.OPENROUTER_API_KEY = "or-test-key";
    process.env.OPENROUTER_FALLBACK_MODEL = "custom/free-model";

    const mockFetch = jest
      .fn()
      .mockResolvedValue({
        ok: false,
        status: 502,
        text: async () => "502",
      });
    mockFetch.mockResolvedValueOnce({ ok: false, status: 502, text: async () => "502" });
    mockFetch.mockResolvedValueOnce({ ok: false, status: 502, text: async () => "502" });
    mockFetch.mockResolvedValueOnce({ ok: false, status: 502, text: async () => "502" });
    mockFetch.mockResolvedValueOnce({ ok: false, status: 502, text: async () => "502" });
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{ message: { role: "assistant", content: "[]" } }],
      }),
    });

    const result = await callGemini(
      [{ parts: [{ text: "Generate quiz array" }] }],
      undefined,
      { type: "ARRAY", items: { type: "OBJECT" } },
      2,
      { tier: "interactive", baseDelayMs: 0, fetchFn: mockFetch as unknown as typeof fetch }
    );

    expect(result).toBe("[]");
    const parsedBody = JSON.parse((mockFetch.mock.calls[4][1] as RequestInit).body as string);
    expect(parsedBody.model).toBe("custom/free-model");
    expect(parsedBody.response_format).toBeUndefined();
  });

  it("returns a sanitized friendly message on total outage when OPENROUTER_API_KEY is unset", async () => {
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
    // Only primary (2 attempts) + fallback Gemini (2 attempts) — OpenRouter NOT called
    expect(mockFetch).toHaveBeenCalledTimes(4);
  });

  it("fails fast on non-retryable 400 errors without retrying or invoking OpenRouter", async () => {
    process.env.OPENROUTER_API_KEY = "or-test-key";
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

  it("extractJsonPayload strips markdown code fences cleanly", () => {
    expect(extractJsonPayload("```json\n{\"a\":1}\n```")).toBe("{\"a\":1}");
    expect(extractJsonPayload("```\n[1,2,3]\n```")).toBe("[1,2,3]");
    expect(extractJsonPayload("  {\"ok\":true}  ")).toBe("{\"ok\":true}");
  });
});
