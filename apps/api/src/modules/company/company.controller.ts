import type { Request, Response } from 'express';
import { ok } from '../../utils/responses';
import { requireLocalUserId, requireLocalUserIdWithOptionalRole } from '../../auth/request-access';
import { objectStorage } from '../../storage/object-storage';
import { companyService } from './company.service';
import { companyJobsService } from './company-jobs.service';
import type { z } from 'zod';
import type {
  CandidateUserIdParams,
  CompareCandidatesQuery,
  CreateCompanyJobBody,
  CompanyJobIdParams,
  ListCandidatesQuery,
  ListPublishedJobsQuery,
  PatchJobResponseBody,
  UpdateCompanyJobBody,
  ShortlistApplicationBody,
  ExtendJobDeadlineBody
} from './company.validation';
import { jobFileCompleteBodySchema, jobFilePresignBodySchema } from './company.validation';

type JobFilePresignBody = z.infer<typeof jobFilePresignBodySchema>;
type JobFileCompleteBody = z.infer<typeof jobFileCompleteBodySchema>;

export const listCandidates = async (req: Request, res: Response): Promise<void> => {
  const query = (req.validated?.query ?? req.query) as ListCandidatesQuery;
  const result = await companyService.listCandidates(query);
  ok(res, result);
};

export const getCandidateDetail = async (req: Request, res: Response): Promise<void> => {
  const params = (req.validated?.params ?? req.params) as CandidateUserIdParams;
  const result = await companyService.getCandidateDetail(params.userId);
  ok(res, result);
};

export const compareCandidates = async (req: Request, res: Response): Promise<void> => {
  const query = (req.validated?.query ?? req.query) as CompareCandidatesQuery;
  const result = await companyService.compareCandidates(query);
  ok(res, result);
};

export const getCompanyDashboard = async (req: Request, res: Response): Promise<void> => {
  const companyUserId = requireLocalUserId(req);
  const data = await companyJobsService.getDashboard(companyUserId);
  ok(res, data);
};

export const createCompanyJob = async (req: Request, res: Response): Promise<void> => {
  const companyUserId = requireLocalUserId(req);
  const body = (req.validated?.body ?? req.body) as CreateCompanyJobBody;
  const result = await companyJobsService.createJob(companyUserId, body);
  ok(res, result, 201);
};

export const listCompanyJobs = async (req: Request, res: Response): Promise<void> => {
  const companyUserId = requireLocalUserId(req);
  const result = await companyJobsService.listJobs(companyUserId);
  ok(res, result);
};

export const updateCompanyJob = async (req: Request, res: Response): Promise<void> => {
  const companyUserId = requireLocalUserId(req);
  const params = (req.validated?.params ?? req.params) as CompanyJobIdParams;
  const body = (req.validated?.body ?? req.body) as UpdateCompanyJobBody;
  const result = await companyJobsService.updateJobStatus(companyUserId, params.jobId, body.status);
  ok(res, result);
};

export const recordPublicJobView = async (req: Request, res: Response): Promise<void> => {
  const params = (req.validated?.params ?? req.params) as CompanyJobIdParams;
  const result = await companyJobsService.recordJobView(params.jobId);
  ok(res, result);
};

export const applyToJobPosting = async (req: Request, res: Response): Promise<void> => {
  const candidateUserId = requireLocalUserId(req);
  const params = (req.validated?.params ?? req.params) as CompanyJobIdParams;
  const result = await companyJobsService.applyToJob(params.jobId, candidateUserId);
  ok(res, result, 201);
};

export const shortlistJobApplication = async (req: Request, res: Response): Promise<void> => {
  const companyUserId = requireLocalUserId(req);
  const params = (req.validated?.params ?? req.params) as { applicationId: string };
  const body = (req.validated?.body ?? req.body) as ShortlistApplicationBody;
  const result = await companyJobsService.setShortlisted(
    companyUserId,
    params.applicationId,
    body.shortlisted
  );
  ok(res, result);
};

export const listPublishedJobs = async (req: Request, res: Response): Promise<void> => {
  requireLocalUserId(req);
  const query = (req.validated?.query ?? req.query) as ListPublishedJobsQuery;
  const result = await companyJobsService.listPublishedJobs({
    trackId: query.trackId,
    location: query.location,
    employmentType: query.employmentType,
    workArrangement: query.workArrangement,
    jobField: query.jobField
  });
  ok(res, result);
};

export const extendJobDeadline = async (req: Request, res: Response): Promise<void> => {
  const companyUserId = requireLocalUserId(req);
  const params = (req.validated?.params ?? req.params) as CompanyJobIdParams;
  const body = (req.validated?.body ?? req.body) as ExtendJobDeadlineBody;
  const result = await companyJobsService.extendJobDeadline(companyUserId, params.jobId, body.dueAt);
  ok(res, result);
};

export const getPublishedJobDetail = async (req: Request, res: Response): Promise<void> => {
  const { userId, role } = requireLocalUserIdWithOptionalRole(req);
  const params = (req.validated?.params ?? req.params) as CompanyJobIdParams;
  const result = await companyJobsService.getPublishedJobDetail(params.jobId, userId, role);
  ok(res, result);
};

export const signedUrlJobAttachment = async (req: Request, res: Response): Promise<void> => {
  const { userId, role } = requireLocalUserIdWithOptionalRole(req);
  const { jobId, attachmentId } = (req.validated?.params ?? req.params) as {
    jobId: string;
    attachmentId: string;
  };
  const meta = await companyJobsService.getJobPostingAttachmentDownload(
    jobId,
    attachmentId,
    userId,
    role
  );
  if (meta.url) {
    ok(res, { downloadUrl: meta.url, fileName: meta.fileName, mimeType: meta.mimeType });
    return;
  }
  ok(res, {
    downloadUrl: `/api/job-postings/${jobId}/attachments/${attachmentId}/file`,
    fileName: meta.fileName,
    mimeType: meta.mimeType,
    requiresAuthFetch: true as const
  });
};

export const streamJobAttachmentFile = async (req: Request, res: Response): Promise<void> => {
  const { userId, role } = requireLocalUserIdWithOptionalRole(req);
  const { jobId, attachmentId } = (req.validated?.params ?? req.params) as {
    jobId: string;
    attachmentId: string;
  };
  const meta = await companyJobsService.getJobPostingAttachmentDownload(
    jobId,
    attachmentId,
    userId,
    role
  );
  if (meta.url) {
    res.redirect(302, meta.url);
    return;
  }
  res.setHeader('Content-Type', meta.mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(meta.fileName)}"`);
  objectStorage.createReadStream(meta.storageKey).pipe(res);
};

export const signedUrlResponseFile = async (req: Request, res: Response): Promise<void> => {
  const { userId, role } = requireLocalUserIdWithOptionalRole(req);
  const { fileId } = (req.validated?.params ?? req.params) as { fileId: string };
  const meta = await companyJobsService.getResponseFileDownload(fileId, userId, role);
  if (meta.url) {
    ok(res, { downloadUrl: meta.url, fileName: meta.fileName, mimeType: meta.mimeType });
    return;
  }
  ok(res, {
    downloadUrl: `/api/job-response-files/${fileId}/file`,
    fileName: meta.fileName,
    mimeType: meta.mimeType,
    requiresAuthFetch: true as const
  });
};

export const streamResponseFile = async (req: Request, res: Response): Promise<void> => {
  const { userId, role } = requireLocalUserIdWithOptionalRole(req);
  const { fileId } = (req.validated?.params ?? req.params) as { fileId: string };
  const meta = await companyJobsService.getResponseFileDownload(fileId, userId, role);
  if (meta.url) {
    res.redirect(302, meta.url);
    return;
  }
  res.setHeader('Content-Type', meta.mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(meta.fileName)}"`);
  objectStorage.createReadStream(meta.storageKey).pipe(res);
};

export const ensureJobResponseDraft = async (req: Request, res: Response): Promise<void> => {
  const candidateUserId = requireLocalUserId(req);
  const params = (req.validated?.params ?? req.params) as CompanyJobIdParams;
  const result = await companyJobsService.ensureJobResponseDraft(params.jobId, candidateUserId);
  ok(res, result);
};

export const patchJobResponse = async (req: Request, res: Response): Promise<void> => {
  const candidateUserId = requireLocalUserId(req);
  const params = (req.validated?.params ?? req.params) as CompanyJobIdParams;
  const body = (req.validated?.body ?? req.body) as PatchJobResponseBody;
  const result = await companyJobsService.patchJobResponse(params.jobId, candidateUserId, {
    text: body.text,
    repoUrl: body.repoUrl,
    submit: body.submit
  });
  ok(res, result);
};

export const uploadJobResponseFiles = async (req: Request, res: Response): Promise<void> => {
  const candidateUserId = requireLocalUserId(req);
  const params = (req.validated?.params ?? req.params) as CompanyJobIdParams;
  const files = req.files as Express.Multer.File[] | undefined;
  if (!files?.length) {
    res.status(400).json({ success: false, error: { message: 'No files', code: 'NO_FILES' } });
    return;
  }
  const result = await companyJobsService.addResponseFiles(params.jobId, candidateUserId, files);
  ok(res, result, 201);
};

export const deleteJobResponseFile = async (req: Request, res: Response): Promise<void> => {
  const candidateUserId = requireLocalUserId(req);
  const { jobId, fileId } = (req.validated?.params ?? req.params) as {
    jobId: string;
    fileId: string;
  };
  const result = await companyJobsService.deleteResponseFile(jobId, candidateUserId, fileId);
  ok(res, result);
};

export const uploadJobPostingAttachments = async (req: Request, res: Response): Promise<void> => {
  const companyUserId = requireLocalUserId(req);
  const params = (req.validated?.params ?? req.params) as CompanyJobIdParams;
  const files = req.files as Express.Multer.File[] | undefined;
  if (!files?.length) {
    res.status(400).json({ success: false, error: { message: 'No files', code: 'NO_FILES' } });
    return;
  }
  const result = await companyJobsService.addJobAttachments(companyUserId, params.jobId, files);
  ok(res, result, 201);
};

export const presignJobPostingAttachment = async (req: Request, res: Response): Promise<void> => {
  const companyUserId = requireLocalUserId(req);
  const params = (req.validated?.params ?? req.params) as CompanyJobIdParams;
  const body = (req.validated?.body ?? req.body) as JobFilePresignBody;
  const result = await companyJobsService.presignJobAttachmentUpload(companyUserId, params.jobId, body);
  ok(res, result);
};

export const completeJobPostingAttachment = async (req: Request, res: Response): Promise<void> => {
  const companyUserId = requireLocalUserId(req);
  const params = (req.validated?.params ?? req.params) as CompanyJobIdParams;
  const body = (req.validated?.body ?? req.body) as JobFileCompleteBody;
  const result = await companyJobsService.completeJobAttachmentUpload(companyUserId, params.jobId, body);
  ok(res, result, 201);
};

export const presignJobResponseFile = async (req: Request, res: Response): Promise<void> => {
  const candidateUserId = requireLocalUserId(req);
  const params = (req.validated?.params ?? req.params) as CompanyJobIdParams;
  const body = (req.validated?.body ?? req.body) as JobFilePresignBody;
  const result = await companyJobsService.presignResponseFileUpload(
    params.jobId,
    candidateUserId,
    body
  );
  ok(res, result);
};

export const completeJobResponseFile = async (req: Request, res: Response): Promise<void> => {
  const candidateUserId = requireLocalUserId(req);
  const params = (req.validated?.params ?? req.params) as CompanyJobIdParams;
  const body = (req.validated?.body ?? req.body) as JobFileCompleteBody;
  const result = await companyJobsService.completeResponseFileUpload(
    params.jobId,
    candidateUserId,
    body
  );
  ok(res, result, 201);
};

export const listJobResponsesForCompany = async (req: Request, res: Response): Promise<void> => {
  const companyUserId = requireLocalUserId(req);
  const params = (req.validated?.params ?? req.params) as CompanyJobIdParams;
  const result = await companyJobsService.listJobResponsesForCompany(companyUserId, params.jobId);
  ok(res, result);
};
