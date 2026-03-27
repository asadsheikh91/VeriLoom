/**
 * ai.service getProvider() branches — config is mocked; no OpenAI calls.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const aiState = {
  provider: "openai" as "openai" | undefined,
  apiKey: "sk-test-key",
  model: "gpt-test-model",
};

vi.mock("../../src/config", () => ({
  config: {
    get ai() {
      return {
        provider: aiState.provider,
        openai: { apiKey: aiState.apiKey, model: aiState.model },
      };
    },
  },
}));

import { aiService, resetAiProviderCache } from "../../src/modules/ai/ai.service";
import { OpenAiProvider } from "../../src/modules/ai/openai.provider";

describe("aiService.getProvider", () => {
  beforeEach(() => {
    resetAiProviderCache();
    aiState.provider = "openai";
    aiState.apiKey = "sk-test-key";
    aiState.model = "gpt-test-model";
  });

  it("throws ApiError 501 AI_NOT_CONFIGURED when provider is not openai", () => {
    aiState.provider = undefined;
    expect(() => aiService.getProvider()).toThrowError(
      expect.objectContaining({
        statusCode: 501,
        code: "AI_NOT_CONFIGURED",
      })
    );
  });

  it("throws ApiError 501 when OpenAI API key is missing", () => {
    aiState.apiKey = "";
    expect(() => aiService.getProvider()).toThrowError(
      expect.objectContaining({
        statusCode: 501,
        code: "AI_NOT_CONFIGURED",
      })
    );
  });

  it("returns an OpenAiProvider and caches the same instance", () => {
    const a = aiService.getProvider();
    const b = aiService.getProvider();
    expect(a).toBeInstanceOf(OpenAiProvider);
    expect(a).toBe(b);
  });

  it("resetAiProviderCache allows constructing a fresh provider after config change", () => {
    const first = aiService.getProvider();
    resetAiProviderCache();
    aiState.model = "gpt-other";
    const second = aiService.getProvider();
    expect(second).toBeInstanceOf(OpenAiProvider);
    expect(second).not.toBe(first);
  });
});
