import type { Express } from 'express';
import { ok } from '../utils/responses';
import { registerAuthModuleRoutes } from '../modules/auth/auth.routes';
import { registerProfilesModuleRoutes } from '../modules/profiles/profiles.routes';
import { registerTracksModuleRoutes } from '../modules/tracks/tracks.routes';
import { registerTasksModuleRoutes } from '../modules/tasks/tasks.routes';
import { registerSubmissionsModuleRoutes } from '../modules/submissions/submissions.routes';
import { registerEvaluationsModuleRoutes } from '../modules/evaluations/evaluations.routes';
import { registerSkillProfilesModuleRoutes } from '../modules/skill-profiles/skill-profiles.routes';
import { registerCompanyModuleRoutes } from '../modules/company/company.routes';
import { registerAdminModuleRoutes } from '../modules/admin/admin.routes';
import { registerJobAssessmentsRoutes } from '../modules/job-assessments/job-assessments.routes';
import { registerJobEvaluationsRoutes } from '../modules/job-evaluations/job-evaluations.routes';

export const registerRoutes = (app: Express) => {
  app.get('/api/health', (_req, res) => {
    ok(res, { status: 'ok' });
  });

  // Optional versioned namespace foundation (keeps existing /api/* working).
  app.get('/api/v1/health', (_req, res) => {
    ok(res, { status: 'ok' });
  });

  registerAuthModuleRoutes(app);
  registerProfilesModuleRoutes(app);
  registerTracksModuleRoutes(app);
  registerTasksModuleRoutes(app);
  registerSubmissionsModuleRoutes(app);
  registerEvaluationsModuleRoutes(app);
  registerSkillProfilesModuleRoutes(app);
  registerCompanyModuleRoutes(app);
  registerAdminModuleRoutes(app);
  registerJobAssessmentsRoutes(app);
  registerJobEvaluationsRoutes(app);
};

