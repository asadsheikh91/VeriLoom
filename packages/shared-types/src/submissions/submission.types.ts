export type SubmissionStatus = 'PENDING' | 'UNDER_REVIEW' | 'COMPLETED' | 'REJECTED';

export interface Submission {
  id: string;
  taskId: string;
  userId: string;
  repositoryUrl?: string;
  attachments: string[];
  explanation: string;
  status: SubmissionStatus;
  score?: number;
  createdAt: string;
  updatedAt: string;
}

