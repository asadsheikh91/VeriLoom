import type { ApiCheck, RepoSnapshot } from '../repo/github-repo.reader';

// ─────────────────────────────────────────────────────────────
// AI types specific to the job evaluation pipeline.
// These are separate from the existing skill-track evaluation types.
// ─────────────────────────────────────────────────────────────

/** The candidate's repository as read by the evaluator (or why it could not be read). */
export type RepoInput = {
  snapshot: RepoSnapshot | null;
  apiChecks: ApiCheck[];
  error: string | null;
};

export type JobAssessmentQuestionInput = {
  questionId: string;
  order: number;
  questionText: string;
  maxMarks: number;
  scoringCriteria: string;
};

/** Input for Stage 1 scoring — the candidate's full submission against the rubric. */
export type ScoreStage1Input = {
  jobTitle: string;
  jobDescription: string;
  questions: JobAssessmentQuestionInput[];
  submission: {
    responseText: string | null;
    repoUrl: string | null;
    fileNames: string[]; // uploaded attachments: names only — their content is not read
    /** Present when the candidate supplied a repository link. */
    repo?: RepoInput;
  };
};

/** Per-question result returned by the AI for Stage 1. */
export type Stage1QuestionScore = {
  questionId: string;
  awardedMarks: number;
  maxMarks: number;
  /** 4-5 line explanation of why these marks were awarded. */
  remark: string;
};

export type ScoreStage1Result = {
  questionScores: Stage1QuestionScore[];
};

// ─────────────────────────────────────────────────────────────

/** Input for Stage 2 question generation. */
export type GenerateStage2QuestionsInput = {
  jobTitle: string;
  jobDescription: string;
  assessmentQuestions: Array<{ questionText: string; maxMarks: number }>;
  candidateSubmission: {
    responseText: string | null;
    repoUrl: string | null;
  };
  stage1Scores: Array<{ questionText: string; awardedMarks: number; maxMarks: number; remark: string }>;
  questionCount: number; // 3-5
};

export type GeneratedStage2Question = {
  order: number;
  questionText: string;
};

export type GenerateStage2QuestionsResult = {
  questions: GeneratedStage2Question[];
};

// ─────────────────────────────────────────────────────────────

/** Input for Stage 2 answer scoring. */
export type ScoreStage2AnswersInput = {
  jobTitle: string;
  candidateSubmissionSummary: string; // brief context from Stage 1
  questionsAndAnswers: Array<{
    questionId: string;
    questionText: string;
    answerText: string | null;
    skipped: boolean;
    timeSpentSeconds: number;
    maxMarks: number;
  }>;
};

export type Stage2AnswerScore = {
  questionId: string;
  awardedMarks: number;
  maxMarks: number;
  remark: string;
};

export type ScoreStage2AnswersResult = {
  answerScores: Stage2AnswerScore[];
};

// ─────────────────────────────────────────────────────────────

/** Input for the live interview: decide whether one more probing question is warranted. */
export type InterviewFollowUpInput = {
  jobTitle: string;
  questionText: string;
  answerText: string;
  /** Short excerpt of the candidate's Stage 1 write-up, for context. */
  submissionSummary: string;
};

export type InterviewFollowUpResult = {
  /** Null when the answer was thorough enough that no follow-up is needed. */
  followUp: string | null;
};

// ─────────────────────────────────────────────────────────────

/** Interface that any job-evaluation AI provider must satisfy. */
export interface JobEvaluationAiProvider {
  generateInterviewFollowUp(input: InterviewFollowUpInput): Promise<InterviewFollowUpResult>;
  scoreStage1(input: ScoreStage1Input): Promise<ScoreStage1Result>;
  generateStage2Questions(input: GenerateStage2QuestionsInput): Promise<GenerateStage2QuestionsResult>;
  scoreStage2Answers(input: ScoreStage2AnswersInput): Promise<ScoreStage2AnswersResult>;
}
