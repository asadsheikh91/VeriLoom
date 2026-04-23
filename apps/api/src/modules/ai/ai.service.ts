import { ApiError } from '../../errors/ApiError';
import { config } from '../../config';
import type { AiProvider } from './ai.provider';
import { OpenAiProvider } from './openai.provider';
import { ClaudeProvider } from './claude.provider';
import type { JobEvaluationAiProvider } from './job-evaluation.types';

let provider: AiProvider | null = null;
let jobEvalProvider: JobEvaluationAiProvider | null = null;

/** Clears cached provider instances (used by unit tests only). */
export function resetAiProviderCache(): void {
  provider = null;
  jobEvalProvider = null;
}

export const aiService = {
  /** Returns the legacy AiProvider for skill-track evaluations. */
  getProvider: (): AiProvider => {
    if (provider) return provider;

    if (config.ai.provider === 'claude') {
      const apiKey = config.ai.claude.apiKey;
      if (!apiKey) {
        throw new ApiError('ANTHROPIC_API_KEY is not configured', 501, { code: 'AI_NOT_CONFIGURED' });
      }
      provider = new ClaudeProvider({ apiKey, model: config.ai.claude.model });
      return provider;
    }

    if (config.ai.provider === 'openai') {
      const apiKey = config.ai.openai.apiKey;
      if (!apiKey) {
        throw new ApiError('AI provider is not configured', 501, { code: 'AI_NOT_CONFIGURED' });
      }
      provider = new OpenAiProvider({ apiKey, model: config.ai.openai.model });
      return provider;
    }

    throw new ApiError('AI provider is not configured', 501, { code: 'AI_NOT_CONFIGURED' });
  },

  /**
   * Returns the JobEvaluationAiProvider for the Model-B job evaluation pipeline.
   * Requires AI_PROVIDER=claude — Claude is the only supported provider for this path.
   */
  getJobEvalProvider: (): JobEvaluationAiProvider => {
    if (jobEvalProvider) return jobEvalProvider;

    const apiKey = config.ai.claude.apiKey;
    if (!apiKey) {
      throw new ApiError(
        'ANTHROPIC_API_KEY is required for job evaluation. Set AI_PROVIDER=claude and ANTHROPIC_API_KEY in your environment.',
        501,
        { code: 'AI_NOT_CONFIGURED' }
      );
    }

    jobEvalProvider = new ClaudeProvider({ apiKey, model: config.ai.claude.model });
    return jobEvalProvider;
  }
};
