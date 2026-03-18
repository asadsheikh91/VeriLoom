import type { EvaluationStatus } from '@prisma/client';

export type EvaluationDto = {
  id: string;
  submissionId: string;
  evaluatorId: string | null;
  status: EvaluationStatus;
  windowStart: Date | null;
  windowEnd: Date | null;
  finalizedAt: Date | null;
  submissionScore: number | null;
  answersScore: number | null;
  finalScore: number | null;
  feedbackSummary: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type EvaluationQuestionDto = {
  id: string;
  evaluationId: string;
  order: number;
  prompt: string;
  createdAt: Date;
  updatedAt: Date;
};

export type EvaluationAnswerDto = {
  id: string;
  questionId: string;
  userId: string;
  answer: string;
  score: number | null;
  feedback: string | null;
  createdAt: Date;
  updatedAt: Date;
};

