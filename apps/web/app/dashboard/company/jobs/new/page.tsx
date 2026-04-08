'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ArrowLeft } from 'lucide-react';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { uploadCompanyJobAttachmentsFlow } from '@/lib/job-file-upload';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';

type CreateRes = { job: { id: string } };

const EMPLOYMENT = [
  { value: 'FULL_TIME', label: 'Full-time' },
  { value: 'PART_TIME', label: 'Part-time' },
  { value: 'CONTRACT', label: 'Contract' },
  { value: 'INTERNSHIP', label: 'Internship' }
] as const;

export default function PostNewJobPage() {
  const router = useRouter();
  const { refreshMe } = useAuth();
  const [jobTitle, setJobTitle] = useState('');
  const [location, setLocation] = useState('');
  const [employmentType, setEmploymentType] =
    useState<(typeof EMPLOYMENT)[number]['value']>('FULL_TIME');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [dueLocal, setDueLocal] = useState('');
  const [files, setFiles] = useState<FileList | null>(null);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (!jobTitle.trim() || !description.trim() || !instructions.trim() || !dueLocal) {
      setMessage({
        type: 'err',
        text: 'Title, role description, assignment instructions, and due date are required.'
      });
      return;
    }
    if (files?.length && files.length > 3) {
      setMessage({ type: 'err', text: 'You can upload up to 3 files.' });
      return;
    }
    if (files?.length) {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!file) continue;
        if (file.size > 10 * 1024 * 1024) {
          setMessage({ type: 'err', text: `${file.name} exceeds 10MB.` });
          return;
        }
      }
    }

    const dueAt = new Date(dueLocal);
    if (Number.isNaN(dueAt.getTime())) {
      setMessage({ type: 'err', text: 'Invalid due date.' });
      return;
    }
    setSubmitting(true);
    try {
      const sessionToken = await refreshMe();
      if (!sessionToken) {
        setMessage({ type: 'err', text: 'You must be signed in.' });
        return;
      }

      const postJob = async (authToken: string) => {
        const created = await apiRequest<CreateRes>('/api/company/jobs', {
          method: 'POST',
          token: authToken,
          body: {
            title: jobTitle.trim(),
            location: location.trim() || null,
            employmentType,
            description: description.trim(),
            instructions: instructions.trim(),
            dueAt: dueAt.toISOString()
          }
        });
        const id = created.data.job.id;
        if (files?.length) {
          await uploadCompanyJobAttachmentsFlow(id, authToken, Array.from(files));
        }
      };

      try {
        await postJob(sessionToken);
      } catch (firstErr) {
        if (firstErr instanceof ApiClientError && firstErr.status === 401) {
          const retryToken = await refreshMe();
          if (retryToken) {
            await postJob(retryToken);
          } else {
            throw firstErr;
          }
        } else {
          throw firstErr;
        }
      }

      setMessage({ type: 'ok', text: 'Job published. Redirecting…' });
      setTimeout(() => router.push('/dashboard/company'), 900);
    } catch (err) {
      const text = err instanceof ApiClientError ? err.message : 'Could not save job.';
      setMessage({ type: 'err', text });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <RoleGuard allowedRoles={['COMPANY']}>
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <Link
          href="/dashboard/company"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#6b7280] hover:text-[#84cc16]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back to dashboard
        </Link>

        <div className="rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-[0_12px_40px_rgba(0,0,0,0.08)] sm:p-8">
          <h1 className="text-2xl font-bold text-[#1f2937]">Post a new job</h1>
          <p className="mt-2 text-sm text-[#6b7280]">
            Publish the role immediately. Add assignment-style instructions, a firm due date, and optional
            materials (PDF, DOC/DOCX, images, ZIP)—similar to posting work in Google Classroom.
          </p>

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-8 space-y-5">
            <div>
              <label htmlFor="title" className="mb-1.5 block text-sm font-medium text-[#1f2937]">
                Job title <span className="text-red-500">*</span>
              </label>
              <input
                id="title"
                required
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                className="w-full rounded-2xl border border-[#e5e7eb] bg-[#f8fafc] px-4 py-3 text-[15px] outline-none focus:border-[#84cc16] focus:ring-2 focus:ring-[#84cc16]/25"
                placeholder="Senior Full-stack Engineer"
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="location" className="mb-1.5 block text-sm font-medium text-[#1f2937]">
                  Location
                </label>
                <input
                  id="location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full rounded-2xl border border-[#e5e7eb] bg-[#f8fafc] px-4 py-3 text-[15px] outline-none focus:border-[#84cc16] focus:ring-2 focus:ring-[#84cc16]/25"
                  placeholder="Remote, NYC, …"
                />
              </div>
              <div>
                <label htmlFor="emp" className="mb-1.5 block text-sm font-medium text-[#1f2937]">
                  Employment type <span className="text-red-500">*</span>
                </label>
                <select
                  id="emp"
                  required
                  value={employmentType}
                  onChange={(e) =>
                    setEmploymentType(e.target.value as (typeof EMPLOYMENT)[number]['value'])
                  }
                  className="w-full rounded-2xl border border-[#e5e7eb] bg-[#f8fafc] px-4 py-3 text-[15px] outline-none focus:border-[#84cc16] focus:ring-2 focus:ring-[#84cc16]/25"
                >
                  {EMPLOYMENT.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="due" className="mb-1.5 block text-sm font-medium text-[#1f2937]">
                Submission deadline <span className="text-red-500">*</span>
              </label>
              <input
                id="due"
                type="datetime-local"
                required
                value={dueLocal}
                onChange={(e) => setDueLocal(e.target.value)}
                className="w-full rounded-2xl border border-[#e5e7eb] bg-[#f8fafc] px-4 py-3 text-[15px] outline-none focus:border-[#84cc16] focus:ring-2 focus:ring-[#84cc16]/25"
              />
              <p className="mt-1 text-xs text-[#6b7280]">
                After this time the job is marked expired automatically and submissions are blocked.
              </p>
            </div>

            <div>
              <label htmlFor="desc" className="mb-1.5 block text-sm font-medium text-[#1f2937]">
                Role description <span className="text-red-500">*</span>
              </label>
              <textarea
                id="desc"
                required
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full resize-y rounded-2xl border border-[#e5e7eb] bg-[#f8fafc] px-4 py-3 text-[15px] outline-none focus:border-[#84cc16] focus:ring-2 focus:ring-[#84cc16]/25"
                placeholder="What will they build? Compensation, team, expectations…"
              />
            </div>

            <div>
              <label htmlFor="inst" className="mb-1.5 block text-sm font-medium text-[#1f2937]">
                Assignment instructions <span className="text-red-500">*</span>
              </label>
              <textarea
                id="inst"
                required
                rows={8}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="w-full resize-y rounded-2xl border border-[#e5e7eb] bg-[#f8fafc] px-4 py-3 text-[15px] outline-none focus:border-[#84cc16] focus:ring-2 focus:ring-[#84cc16]/25"
                placeholder="What candidates must deliver, how to format their submission, rubric hints…"
              />
            </div>

            <div>
              <label htmlFor="files" className="mb-1.5 block text-sm font-medium text-[#1f2937]">
                Task materials (optional)
              </label>
              <input
                id="files"
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.zip,image/*"
                onChange={(e) => setFiles(e.target.files)}
                className="block w-full text-sm text-[#6b7280] file:mr-4 file:rounded-xl file:border-0 file:bg-[#ecfccb] file:px-4 file:py-2 file:text-sm file:font-semibold file:text-[#365314]"
              />
              <p className="mt-1 text-xs text-[#9ca3af]">
                PDF, DOC/DOCX, ZIP, or images (JPG/PNG/GIF/WebP) - up to 3 files, 10MB each
              </p>
            </div>

            {message ? (
              <p
                role="status"
                className={`rounded-2xl px-4 py-3 text-sm ${
                  message.type === 'ok'
                    ? 'border border-[#d9f99d] bg-[#f7fee7] text-[#365314]'
                    : 'border border-red-200 bg-red-50 text-red-700'
                }`}
              >
                {message.text}
              </p>
            ) : null}

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-2xl bg-[#84cc16] px-8 py-3.5 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(132,204,22,0.35)] transition hover:bg-[#65a30d] disabled:opacity-50"
              >
                {submitting ? 'Publishing…' : 'Publish job'}
              </button>
              <Link
                href="/dashboard/company"
                className="inline-flex items-center rounded-2xl border border-[#e5e7eb] px-6 py-3.5 text-sm font-semibold text-[#6b7280] hover:bg-[#f9fafb]"
              >
                Cancel
              </Link>
            </div>
          </form>
        </div>
      </div>
    </RoleGuard>
  );
}
