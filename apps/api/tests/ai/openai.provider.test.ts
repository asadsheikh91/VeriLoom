/**
 * OpenAI provider unit tests — global fetch is mocked; no real network calls.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { OpenAiProvider } from "../../src/modules/ai/openai.provider";

const provider = new OpenAiProvider({ apiKey: "test-key", model: "test-model" });

const sampleTask = {
  title: "T",
  description: "D",
  instructions: "I",
  expectedOutput: null as string | null,
};

const sampleSubmission = {
  repoUrl: "https://github.com/x/y" as string | null,
  explanation: "E" as string | null,
  assets: [] as Array<{ kind: string; url: string; filename: string | null }>,
};

const questionId = "11111111-1111-4111-8111-111111111111";

function jsonCompletion(content: unknown) {
  return {
    choices: [{ message: { content: typeof content === "string" ? content : JSON.stringify(content) } }],
  };
}

describe("OpenAiProvider", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(jsonCompletion({})), { status: 200 }))
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    globalThis.fetch = originalFetch;
  });

  it("generateFollowUpQuestions returns parsed questions on success", async () => {
    const payload = {
      questions: [
        { order: 1, prompt: "Q1?" },
        { order: 2, prompt: "Q2?" },
      ],
    };
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify(jsonCompletion(payload)), { status: 200 })
    );

    const out = await provider.generateFollowUpQuestions({
      questionCount: 2,
      task: sampleTask,
      submission: sampleSubmission,
    });
    expect(out).toEqual(payload.questions);
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(1);
    const [, init] = vi.mocked(fetch).mock.calls[0]!;
    expect(init?.headers).toMatchObject({
      Authorization: "Bearer test-key",
      "Content-Type": "application/json",
    });
  });

  it("generateFollowUpQuestions rejects when HTTP status is not ok", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response("rate limited", { status: 429 }));

    await expect(
      provider.generateFollowUpQuestions({
        questionCount: 1,
        task: sampleTask,
        submission: sampleSubmission,
      })
    ).rejects.toThrow(/OPENAI_HTTP_429/);
  });

  it("callJson rejects when message content is missing or not a string", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ choices: [{ message: { content: null } }] }), { status: 200 })
    );
    await expect(
      provider.generateFollowUpQuestions({
        questionCount: 1,
        task: sampleTask,
        submission: sampleSubmission,
      })
    ).rejects.toThrow("OPENAI_BAD_RESPONSE");

    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ choices: [{ message: {} }] }), { status: 200 })
    );
    await expect(
      provider.generateFollowUpQuestions({
        questionCount: 1,
        task: sampleTask,
        submission: sampleSubmission,
      })
    ).rejects.toThrow("OPENAI_BAD_RESPONSE");

    vi.mocked(fetch).mockResolvedValueOnce(new Response(JSON.stringify({ choices: [] }), { status: 200 }));
    await expect(
      provider.generateFollowUpQuestions({
        questionCount: 1,
        task: sampleTask,
        submission: sampleSubmission,
      })
    ).rejects.toThrow("OPENAI_BAD_RESPONSE");
  });

  it("callJson propagates JSON.parse errors for non-JSON content string", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify(jsonCompletion("not-valid-json{{{")), { status: 200 })
    );
    await expect(
      provider.generateFollowUpQuestions({
        questionCount: 1,
        task: sampleTask,
        submission: sampleSubmission,
      })
    ).rejects.toThrow(SyntaxError);
  });

  it("generateFollowUpQuestions rejects when schema validation fails (empty questions)", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify(jsonCompletion({ questions: [] })), { status: 200 })
    );
    await expect(
      provider.generateFollowUpQuestions({
        questionCount: 1,
        task: sampleTask,
        submission: sampleSubmission,
      })
    ).rejects.toMatchObject({ name: "ZodError" });
  });

  it("generateFollowUpQuestions rejects strict JSON with unknown top-level keys", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify(jsonCompletion({ questions: [{ order: 1, prompt: "Q" }], extra: 1 })),
        { status: 200 }
      )
    );
    await expect(
      provider.generateFollowUpQuestions({
        questionCount: 1,
        task: sampleTask,
        submission: sampleSubmission,
      })
    ).rejects.toMatchObject({ name: "ZodError" });
  });

  it("scoreFollowUpAnswers returns parsed scoring on success", async () => {
    const payload = {
      submissionScore: 80,
      answersScore: 90,
      finalScore: 85,
      feedbackSummary: "Solid work.",
      answerScores: [{ questionId, score: 88, feedback: "Good reasoning." }],
    };
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify(jsonCompletion(payload)), { status: 200 })
    );

    const out = await provider.scoreFollowUpAnswers({
      task: { title: "T", instructions: "I" },
      submission: { repoUrl: null, explanation: null },
      questionsAndAnswers: [{ questionId, prompt: "P?", answer: "A" }],
    });
    expect(out).toEqual(payload);
  });

  it("scoreFollowUpAnswers rejects when schema validation fails", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify(
          jsonCompletion({
            submissionScore: 80,
            answersScore: 90,
            finalScore: 85,
            feedbackSummary: "Ok",
            answerScores: [{ questionId: "not-a-uuid", score: 1, feedback: "x" }],
          })
        ),
        { status: 200 }
      )
    );
    await expect(
      provider.scoreFollowUpAnswers({
        task: { title: "T", instructions: "I" },
        submission: { repoUrl: null, explanation: null },
        questionsAndAnswers: [],
      })
    ).rejects.toMatchObject({ name: "ZodError" });
  });

  it("scoreFollowUpAnswers rejects on HTTP error like generate", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response("err", { status: 500 }));
    await expect(
      provider.scoreFollowUpAnswers({
        task: { title: "T", instructions: "I" },
        submission: { repoUrl: null, explanation: null },
        questionsAndAnswers: [{ questionId, prompt: "P", answer: "A" }],
      })
    ).rejects.toThrow(/OPENAI_HTTP_500/);
  });
});
