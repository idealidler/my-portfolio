import { describe, expect, it } from "vitest";
import { aiConfig } from "@/lib/server/config/ai-config";
import { parseAiEnvironment, parseSiteEnvironment } from "@/lib/server/config/env";

describe("environment configuration", () => {
  it("accepts valid AI environment values", () => {
    expect(parseAiEnvironment({ OPENAI_API_KEY: "test-key" })).toEqual({
      OPENAI_API_KEY: "test-key",
    });
  });

  it("rejects a missing API key lazily", () => {
    expect(() => parseAiEnvironment({})).toThrow();
  });

  it("rejects a blank API key", () => {
    expect(() => parseAiEnvironment({ OPENAI_API_KEY: "  " })).toThrow();
  });

  it("rejects an invalid optional site URL", () => {
    expect(() => parseSiteEnvironment({ NEXT_PUBLIC_SITE_URL: "not-a-url" })).toThrow();
  });

  it("keeps the Stage 1 AI defaults centralized", () => {
    expect(aiConfig).toEqual({
      chat: {
        model: "gpt-5.6-luna",
        maxOutputTokens: 2200,
        reasoningEffort: "medium",
        verbosity: "medium",
        modelTimeoutMs: 20000,
      },
      jobFit: {
        model: "gpt-5.6-luna",
        maxOutputTokens: 3000,
        reasoningEffort: "medium",
        verbosity: "medium",
        modelTimeoutMs: 20000,
      },
    });
  });
});
