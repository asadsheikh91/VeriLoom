import type { Express } from 'express';
import multer from 'multer';
import { validateRequest } from '../../middleware/validate-request.middleware';
import { asyncHandler } from '../../utils/async-handler';
import { requireAuth } from '../../middleware/require-auth.middleware';
import { requireRole } from '../../middleware/require-role.middleware';
import {
  applyToJobPosting,
  compareCandidates,
  createCompanyJob,
  deleteJobResponseFile,
  ensureJobResponseDraft,
  extendJobDeadline,
  getCandidateDetail,
  getCompanyDashboard,
  getPublishedJobDetail,
  listCandidates,
  listCompanyJobs,
  listJobResponsesForCompany,
  listPublishedJobs,
  patchJobResponse,
  recordPublicJobView,
  shortlistJobApplication,
  signedUrlJobAttachment,
  signedUrlResponseFile,
  streamJobAttachmentFile,
  streamResponseFile,
  updateCompanyJob,
  uploadJobPostingAttachments,
  uploadJobResponseFiles,
  presignJobPostingAttachment,
  completeJobPostingAttachment,
  presignJobResponseFile,
  completeJobResponseFile
} from './company.controller';
import {
  candidateUserIdParamsSchema,
  compareCandidatesQuerySchema,
  companyJobIdParamsSchema,
  createCompanyJobBodySchema,
  extendJobDeadlineBodySchema,
  jobApplicationIdParamsSchema,
  jobPostingAttachmentParamsSchema,
  jobResponseFileParamsSchema,
  listCandidatesQuerySchema,
  listPublishedJobsQuerySchema,
  patchJobResponseBodySchema,
  shortlistApplicationBodySchema,
  updateCompanyJobBodySchema,
  jobFilePresignBodySchema,
  jobFileCompleteBodySchema
} from './company.validation';
import { z } from 'zod';

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB — matches MAX_UPLOAD_SIZE_MB in shared-config

const responseUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 25 }
});

const jobAttachmentUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 3 }
});

const responseFileIdParamsSchema = z.object({
  fileId: z.string().uuid()
});

export const registerCompanyModuleRoutes = (app: Express) => {
  app.post(
    '/api/public/job-postings/:jobId/view',
    validateRequest({ params: companyJobIdParamsSchema }),
    asyncHandler(recordPublicJobView)
  );

  app.get(
    '/api/job-postings',
    requireAuth,
    validateRequest({ query: listPublishedJobsQuerySchema }),
    asyncHandler(listPublishedJobs)
  );

  app.get(
    '/api/job-postings/:jobId',
    requireAuth,
    validateRequest({ params: companyJobIdParamsSchema }),
    asyncHandler(getPublishedJobDetail)
  );

  app.get(
    '/api/job-postings/:jobId/attachments/:attachmentId/signed-url',
    requireAuth,
    validateRequest({ params: jobPostingAttachmentParamsSchema }),
    asyncHandler(signedUrlJobAttachment)
  );

  app.get(
    '/api/job-postings/:jobId/attachments/:attachmentId/file',
    requireAuth,
    validateRequest({ params: jobPostingAttachmentParamsSchema }),
    asyncHandler(streamJobAttachmentFile)
  );

  app.get(
    '/api/job-response-files/:fileId/signed-url',
    requireAuth,
    validateRequest({ params: responseFileIdParamsSchema }),
    asyncHandler(signedUrlResponseFile)
  );

  app.get(
    '/api/job-response-files/:fileId/file',
    requireAuth,
    validateRequest({ params: responseFileIdParamsSchema }),
    asyncHandler(streamResponseFile)
  );

  app.post(
    '/api/job-postings/:jobId/apply',
    requireAuth,
    requireRole('INDIVIDUAL'),
    validateRequest({ params: companyJobIdParamsSchema }),
    asyncHandler(applyToJobPosting)
  );

  app.post(
    '/api/job-postings/:jobId/submissions/me',
    requireAuth,
    requireRole('INDIVIDUAL'),
    validateRequest({ params: companyJobIdParamsSchema }),
    asyncHandler(ensureJobResponseDraft)
  );

  app.patch(
    '/api/job-postings/:jobId/submissions/me',
    requireAuth,
    requireRole('INDIVIDUAL'),
    validateRequest({ params: companyJobIdParamsSchema, body: patchJobResponseBodySchema }),
    asyncHandler(patchJobResponse)
  );

  app.post(
    '/api/job-postings/:jobId/submissions/me/files/presign',
    requireAuth,
    requireRole('INDIVIDUAL'),
    validateRequest({ params: companyJobIdParamsSchema, body: jobFilePresignBodySchema }),
    asyncHandler(presignJobResponseFile)
  );

  app.post(
    '/api/job-postings/:jobId/submissions/me/files/complete',
    requireAuth,
    requireRole('INDIVIDUAL'),
    validateRequest({ params: companyJobIdParamsSchema, body: jobFileCompleteBodySchema }),
    asyncHandler(completeJobResponseFile)
  );

  app.post(
    '/api/job-postings/:jobId/submissions/me/files',
    requireAuth,
    requireRole('INDIVIDUAL'),
    validateRequest({ params: companyJobIdParamsSchema }),
    responseUpload.array('files', 20),
    asyncHandler(uploadJobResponseFiles)
  );

  app.delete(
    '/api/job-postings/:jobId/submissions/me/files/:fileId',
    requireAuth,
    requireRole('INDIVIDUAL'),
    validateRequest({ params: jobResponseFileParamsSchema }),
    asyncHandler(deleteJobResponseFile)
  );

  app.get(
    '/api/dashboard/company',
    requireAuth,
    requireRole('COMPANY'),
    asyncHandler(getCompanyDashboard)
  );

  app.post(
    '/api/company/jobs',
    requireAuth,
    requireRole('COMPANY'),
    validateRequest({ body: createCompanyJobBodySchema }),
    asyncHandler(createCompanyJob)
  );

  app.get(
    '/api/company/jobs',
    requireAuth,
    requireRole('COMPANY'),
    asyncHandler(listCompanyJobs)
  );

  app.patch(
    '/api/company/jobs/:jobId',
    requireAuth,
    requireRole('COMPANY'),
    validateRequest({ params: companyJobIdParamsSchema, body: updateCompanyJobBodySchema }),
    asyncHandler(updateCompanyJob)
  );

  app.post(
    '/api/company/jobs/:jobId/extend-deadline',
    requireAuth,
    requireRole('COMPANY'),
    validateRequest({ params: companyJobIdParamsSchema, body: extendJobDeadlineBodySchema }),
    asyncHandler(extendJobDeadline)
  );

  app.post(
    '/api/company/jobs/:jobId/attachments/presign',
    requireAuth,
    requireRole('COMPANY'),
    validateRequest({ params: companyJobIdParamsSchema, body: jobFilePresignBodySchema }),
    asyncHandler(presignJobPostingAttachment)
  );

  app.post(
    '/api/company/jobs/:jobId/attachments/complete',
    requireAuth,
    requireRole('COMPANY'),
    validateRequest({ params: companyJobIdParamsSchema, body: jobFileCompleteBodySchema }),
    asyncHandler(completeJobPostingAttachment)
  );

  app.post(
    '/api/company/jobs/:jobId/attachments',
    requireAuth,
    requireRole('COMPANY'),
    validateRequest({ params: companyJobIdParamsSchema }),
    jobAttachmentUpload.array('files', 3),
    asyncHandler(uploadJobPostingAttachments)
  );

  app.get(
    '/api/company/jobs/:jobId/submissions',
    requireAuth,
    requireRole('COMPANY'),
    validateRequest({ params: companyJobIdParamsSchema }),
    asyncHandler(listJobResponsesForCompany)
  );

  app.patch(
    '/api/company/job-applications/:applicationId',
    requireAuth,
    requireRole('COMPANY'),
    validateRequest({
      params: jobApplicationIdParamsSchema,
      body: shortlistApplicationBodySchema
    }),
    asyncHandler(shortlistJobApplication)
  );

  app.get(
    '/api/company/candidates',
    requireAuth,
    requireRole('COMPANY'),
    validateRequest({ query: listCandidatesQuerySchema }),
    asyncHandler(listCandidates)
  );

  app.get(
    '/api/company/candidates/compare',
    requireAuth,
    requireRole('COMPANY'),
    validateRequest({ query: compareCandidatesQuerySchema }),
    asyncHandler(compareCandidates)
  );

  app.get(
    '/api/company/candidates/:userId',
    requireAuth,
    requireRole('COMPANY'),
    validateRequest({ params: candidateUserIdParamsSchema }),
    asyncHandler(getCandidateDetail)
  );
};
