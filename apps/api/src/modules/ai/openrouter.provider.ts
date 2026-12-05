import { ClaudeProvider } from './claude.provider';

const DEFAULT_BASE_URL = 'https://openrouter.ai/api/v1';

type OpenRouterProviderConfig = {
  apiKey: string;
  model: string;
  /** Override for tests / proxies. Defaults to https://openrouter.ai/api/v1 */
  baseUrl?: string;
};

type ChatCompletion = {
  choices?: Array<{
    message?: {
      content?: string | null;
      tool_calls?: Array<{ function?: { name?: string; arguments?: string } }>;
    };
  }>;
};

/** Extract a JSON object from model text that may be wrapped in a ```json fence or prose. */
export const extractJsonObject = (text: string): unknown => {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1] ?? text;
  const start = fenced.indexOf('{');
  const end = fenced.lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error('OPENROUTER_NO_JSON: model returned no JSON object');
  return JSON.parse(fenced.slice(start, end + 1));
};

/**
 * OpenRouter exposes any model (including Claude) behind one OpenAI-compatible API.
 * It reuses every prompt and Zod schema from ClaudeProvider; only the transport differs.
 * Forces a tool call (structured output) and falls back to parsing JSON from plain text
 * for models that ignore `tool_choice`.
 */
export class OpenRouterProvider extends ClaudeProvider {
  constructor(private readonly orCfg: OpenRouterProviderConfig) {
    // The inherited Anthropic client is never used here (no network at construction).
    super({ apiKey: 'unused-openrouter', model: orCfg.model });
  }

  protected override async callWithTool<T>(
    systemPrompt: string,
    userContent: string,
    toolName: string,
    toolDescription: string,
    inputSchema: Record<string, unknown>
  ): Promise<T> {
    const body = JSON.stringify({
      model: this.orCfg.model,
      max_tokens: 4096,
      temperature: 0.1,
      messages: [
        {
          role: 'system',
          content: `${systemPrompt}\n\nRespond by calling the "${toolName}" tool. If you cannot call tools, reply with only a JSON object matching its input schema.`
        },
        { role: 'user', content: userContent }
      ],
      tools: [
        { type: 'function', function: { name: toolName, description: toolDescription, parameters: inputSchema } }
      ],
      tool_choice: { type: 'function', function: { name: toolName } }
    });

    let lastErr: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await fetch(`${this.orCfg.baseUrl ?? DEFAULT_BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.orCfg.apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://github.com/veriloom',
          'X-Title': 'VeriLoom'
        },
        body
      });

      if (res.status === 429 || res.status >= 500) {
        lastErr = new Error(`OPENROUTER_HTTP_${res.status}`);
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
        continue;
      }
      if (!res.ok) {
        throw new Error(`OPENROUTER_HTTP_${res.status}: ${(await res.text()).slice(0, 500)}`);
      }

      const json = (await res.json()) as ChatCompletion;
      const message = json.choices?.[0]?.message;
      const args = message?.tool_calls?.[0]?.function?.arguments;
      if (typeof args === 'string' && args.trim()) return JSON.parse(args) as T;
      if (typeof message?.content === 'string' && message.content.trim()) {
        return extractJsonObject(message.content) as T;
      }
      throw new Error('OPENROUTER_EMPTY: model returned neither a tool call nor JSON');
    }
    throw lastErr instanceof Error ? lastErr : new Error('OPENROUTER_FAILED');
  }
}
