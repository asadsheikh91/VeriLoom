export type AiGenerateQuestionsInput = {
  task: {
    title: string;
    description: string;
    instructions: string;
    expectedOutput: string | null;
  };
  submission: {
    repoUrl: string | null;
    explanation: string | null;
    assets: Array<{ kind: string; url: string; filename: string | null }>;
  };
  questionCount: number;
};

export type AiGeneratedQuestion = { order: number; prompt: string };

export type AiScoreAnswersInput = {
  task: {
    title: string;
    instructions: string;
  };
  submission: {
    repoUrl: string | null;
    explanation: string | null;
  };
  questionsAndAnswers: Array<{
    questionId: string;
    prompt: string;
    answer: string;
  }>;
};

export type AiAnswerScore = {
  questionId: string;
  score: number; // 0-100
  feedback: string;
};

export type AiScoringResult = {
  submissionScore: number; // 0-100
  answerScores: AiAnswerScore[];
  answersScore: number; // 0-100
  finalScore: number; // 0-100
  feedbackSummary: string;
};

