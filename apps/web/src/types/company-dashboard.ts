export type CompanyDashboardKpis = {
  totalJobsPosted: number;
  activeJobs: number;
  totalCandidates: number;
  taskAttempts: number;
  qualifiedCandidates: number;
  averageCandidateScore: number | null;
  applicationsSubmitted: number;
};

export type CompanyDashboardFunnel = {
  jobsViewed: number;
  applicationsSubmitted: number;
  taskAttempts: number;
  evaluationsCompleted: number;
  qualifiedCandidates: number;
  shortlistedCandidates: number;
};

export type EngagementChartPoint = {
  date: string;
  attempts: number;
  applications: number;
};

export type JobPerformanceRow = {
  id: string;
  title: string;
  status: string;
  track: { id: string; title: string; slug: string };
  location: string | null;
  employmentType: string;
  applicants: number;
  taskAttempts: number;
  averageScore: number | null;
  qualifiedCount: number;
  viewCount: number;
  dueAt?: string;
  createdAt: string;
};

export type TopCandidateRow = {
  userId: string;
  name: string;
  jobTitle: string;
  score: number;
  completionStatus: string;
  evaluatedAt: string;
  taskTitle: string;
  applicationId: string | null;
};

export type ActivityItem = {
  kind: string;
  at: string;
  title: string;
  detail: string | null;
  refId: string;
};

export type CompanyDashboardData = {
  kpis: CompanyDashboardKpis;
  funnel: CompanyDashboardFunnel;
  engagementChart: EngagementChartPoint[];
  overallPassRate: number | null;
  jobPerformance: JobPerformanceRow[];
  topCandidates: TopCandidateRow[];
  recentActivity: ActivityItem[];
  hasJobs: boolean;
};
