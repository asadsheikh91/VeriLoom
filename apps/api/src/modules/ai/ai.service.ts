import { ApiError } from '../../errors/ApiError';
import { config } from '../../config';
import type { AiProvider } from './ai.provider';
import { OpenAiProvider } from './openai.provider';

let provider: AiProvider | null = null;

/** Clears the cached provider instance (used by unit tests only). */
export function resetAiProviderCache(): void {
  provider = null;
}

export const aiService = {
  getProvider: (): AiProvider => {
    if (provider) return provider;
    if (config.ai.provider !== 'openai') {
      throw new ApiError('AI provider is not configured', 501, { code: 'AI_NOT_CONFIGURED' });
    }
    const apiKey = config.ai.openai.apiKey;
    if (!apiKey) {
      throw new ApiError('AI provider is not configured', 501, { code: 'AI_NOT_CONFIGURED' });
    }
    provider = new OpenAiProvider({ apiKey, model: config.ai.openai.model });
    return provider;
  }
};

