import type { AiGenerateQuestionsInput, AiGeneratedQuestion, AiScoreAnswersInput, AiScoringResult } from './ai.types';

export interface AiProvider {
  generateFollowUpQuestions(input: AiGenerateQuestionsInput): Promise<AiGeneratedQuestion[]>;
  scoreFollowUpAnswers(input: AiScoreAnswersInput): Promise<AiScoringResult>;
}

