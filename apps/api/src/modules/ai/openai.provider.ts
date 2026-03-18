import { z } from 'zod';
import type { AiProvider } from './ai.provider';
import type {
  AiGenerateQuestionsInput,
  AiGeneratedQuestion,
  AiScoreAnswersInput,
  AiScoringResult
} from './ai.types';

const questionsSchema = z
  .object({
    questions: z
      .array(
        z.object({
          order: z.number().int().min(1).max(50),
          prompt: z.string().min(1).max(5000)
        })
      )
      .min(1)
      .max(50)
  })
  .strict();

const scoringSchema = z
  .object({
    submissionScore: z.number().int().min(0).max(100),
    answersScore: z.number().int().min(0).max(100),
    finalScore: z.number().int().min(0).max(100),
    feedbackSummary: z.string().min(1).max(20000),
    answerScores: z
      .array(
        z.object({
          questionId: z.string().uuid(),
          score: z.number().int().min(0).max(100),
          feedback: z.string().min(1).max(20000)
        })
      )
      .min(1)
      .max(50)
  })
  .strict();

type OpenAiProviderConfig = {
  apiKey: string;
  model: string;
};

export class OpenAiProvider implements AiProvider {
  constructor(private readonly cfg: OpenAiProviderConfig) {}

  private async callJson(system: string, user: string): Promise<unknown> {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.cfg.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: this.cfg.model,
        temperature: 0.2,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user }
        ],
        response_format: { type: 'json_object' }
      })
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`OPENAI_HTTP_${res.status}:${text}`);
    }

    const json = (await res.json()) as unknown;
    const content = (json as { choices?: Array<{ message?: { content?: unknown } }> })?.choices?.[0]?.message?.content;
    if (typeof content !== 'string') throw new Error('OPENAI_BAD_RESPONSE');
    return JSON.parse(content);
  }

  async generateFollowUpQuestions(input: AiGenerateQuestionsInput): Promise<AiGeneratedQuestion[]> {
    const system = [
      'You are an expert technical evaluator for a task-based hiring platform.',
      'Generate targeted follow-up questions based on the task and what the candidate actually submitted.',
      'Return ONLY valid JSON matching: { "questions": [ { "order": 1, "prompt": "..." }, ... ] }.',
      'Questions must probe understanding, tradeoffs, missing requirements, and correctness.',
      'Do not include answers.'
    ].join('\n');

    const user = JSON.stringify(
      {
        questionCount: input.questionCount,
        task: input.task,
        submission: input.submission
      },
      null,
      2
    );

    const raw = await this.callJson(system, user);
    const parsed = questionsSchema.parse(raw);
    return parsed.questions;
  }

  async scoreFollowUpAnswers(input: AiScoreAnswersInput): Promise<AiScoringResult> {
    const system = [
      'You are an expert evaluator. Score candidate answers based on task context and submission context.',
      'Return ONLY valid JSON matching:',
      '{ "submissionScore": 0-100, "answersScore": 0-100, "finalScore": 0-100, "feedbackSummary": "...", "answerScores": [ { "questionId": "...", "score": 0-100, "feedback": "..." } ] }.',
      'Be strict, concrete, and explain feedback. Do not hallucinate repository contents; rely only on provided context.'
    ].join('\n');

    const user = JSON.stringify(input, null, 2);
    const raw = await this.callJson(system, user);
    return scoringSchema.parse(raw);
  }
}

