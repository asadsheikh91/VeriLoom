export type IndividualProfileDto = {
  id: string;
  userId: string;
  fullName: string;
  headline: string | null;
  bio: string | null;
  githubUrl: string | null;
  portfolioUrl: string | null;
  linkedinUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CompanyProfileDto = {
  id: string;
  userId: string;
  companyName: string;
  website: string | null;
  industry: string | null;
  description: string | null;
  termsAcceptedAt: Date;
  createdAt: Date;
  updatedAt: Date;
};

export type MyProfileDto = IndividualProfileDto | CompanyProfileDto | null;
