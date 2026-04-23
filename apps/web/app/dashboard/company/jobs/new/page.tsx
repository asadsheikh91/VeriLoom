'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, Info, Plus, Trash2 } from 'lucide-react';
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

const ARRANGEMENTS = [
  { value: 'ONSITE', label: 'On-site' },
  { value: 'REMOTE', label: 'Remote' },
  { value: 'HYBRID', label: 'Hybrid' }
] as const;

type Question = {
  order: number;
  questionText: string;
  maxMarks: number;
  scoringCriteria: string;
};

const emptyQuestion = (order: number): Question => ({
  order,
  questionText: '',
  maxMarks: 0,
  scoringCriteria: ''
});

export default function PostNewJobPage() {
  const router = useRouter();
  const { refreshMe } = useAuth();
  const [step, setStep] = useState<1 | 2>(1);

  // Step 1 fields
  const [jobTitle, setJobTitle] = useState('');
  const [location, setLocation] = useState('');
  const [jobField, setJobField] = useState('');
  const [employmentType, setEmploymentType] = useState<(typeof EMPLOYMENT)[number]['value']>('FULL_TIME');
  const [workArrangement, setWorkArrangement] = useState<(typeof ARRANGEMENTS)[number]['value']>('ONSITE');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [dueLocal, setDueLocal] = useState('');
  const [files, setFiles] = useState<FileList | null>(null);

  // Step 2 fields
  const [questions, setQuestions] = useState<Question[]>([emptyQuestion(1)]);

  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const totalMarks = questions.reduce((s, q) => s + (q.maxMarks || 0), 0);
  const marksOk = totalMarks === 100;

  // ─── Step 1 validation ────────────────────────────────────────
  const goToStep2 = (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (!jobTitle.trim() || !description.trim() || !instructions.trim() || !dueLocal) {
      setMessage({ type: 'err', text: 'Title, description, instructions, and due date are required.' });
      return;
    }
    const dueAt = new Date(dueLocal);
    if (Number.isNaN(dueAt.getTime()) || dueAt <= new Date()) {
      setMessage({ type: 'err', text: 'Due date must be in the future.' });
      return;
    }
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // ─── Question helpers ─────────────────────────────────────────
  const addQuestion = () => {
    if (questions.length >= 10) return;
    setQuestions((qs) => [...qs, emptyQuestion(qs.length + 1)]);
  };

  const removeQuestion = (idx: number) => {
    setQuestions((qs) => qs.filter((_, i) => i !== idx).map((q, i) => ({ ...q, order: i + 1 })));
  };

  const updateQuestion = <K extends keyof Question>(idx: number, key: K, val: Question[K]) => {
    setQuestions((qs) => qs.map((q, i) => (i === idx ? { ...q, [key]: val } : q)));
  };

  // ─── Final submit ─────────────────────────────────────────────
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);

    if (!marksOk) {
      setMessage({ type: 'err', text: `Marks must sum to exactly 100. Current total: ${totalMarks}.` });
      return;
    }
    for (const q of questions) {
      if (!q.questionText.trim() || q.scoringCriteria.trim().length < 20 || q.maxMarks < 1) {
        setMessage({ type: 'err', text: 'All questions need text, marks ≥ 1, and detailed scoring criteria.' });
        return;
      }
    }
    if (files?.length && files.length > 3) {
      setMessage({ type: 'err', text: 'Up to 3 material files allowed.' });
      return;
    }

    setSubmitting(true);
    try {
      const sessionToken = await refreshMe();
      if (!sessionToken) { setMessage({ type: 'err', text: 'Sign in required.' }); return; }

      const doPost = async (authToken: string) => {
        const dueAt = new Date(dueLocal).toISOString();
        const created = await apiRequest<CreateRes>('/api/company/jobs', {
          method: 'POST',
          token: authToken,
          body: {
            title: jobTitle.trim(),
            location: location.trim() || null,
            jobField: jobField.trim() || null,
            employmentType,
            workArrangement,
            description: description.trim(),
            instructions: instructions.trim(),
            dueAt,
            assessmentQuestions: questions.map((q) => ({
              order: q.order,
              questionText: q.questionText.trim(),
              maxMarks: q.maxMarks,
              scoringCriteria: q.scoringCriteria.trim()
            }))
          }
        });
        const id = created.data.job.id;
        if (files?.length) {
          await uploadCompanyJobAttachmentsFlow(id, authToken, Array.from(files));
        }
      };

      try {
        await doPost(sessionToken);
      } catch (firstErr) {
        if (firstErr instanceof ApiClientError && firstErr.status === 401) {
          const retryToken = await refreshMe();
          if (retryToken) await doPost(retryToken);
          else throw firstErr;
        } else {
          throw firstErr;
        }
      }

      setMessage({ type: 'ok', text: 'Job published. Redirecting…' });
      setTimeout(() => router.push('/dashboard/company'), 900);
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof ApiClientError ? err.message : 'Could not save job.' });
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

        {/* Step indicator */}
        <div className="flex items-center gap-3">
          {[
            { n: 1, label: 'Job details' },
            { n: 2, label: 'Assessment rubric' }
          ].map(({ n, label }, i) => (
            <div key={n} className="flex items-center gap-2">
              {i > 0 && <div className="h-px w-8 bg-[#e5e7eb]" />}
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                    step === n
                      ? 'bg-[#84cc16] text-white'
                      : step > n
                      ? 'bg-[#d9f99d] text-[#365314]'
                      : 'bg-[#f3f4f6] text-[#9ca3af]'
                  }`}
                >
                  {n}
                </span>
                <span
                  className={`text-sm font-semibold ${
                    step === n ? 'text-[#1f2937]' : 'text-[#9ca3af]'
                  }`}
                >
                  {label}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* ── STEP 1: Job details ─────────────────────────────────── */}
        {step === 1 && (
          <div className="rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-sm sm:p-8">
            <h1 className="text-2xl font-bold text-[#1f2937]">Job details</h1>
            <p className="mt-2 text-sm text-[#6b7280]">
              Define the role. In the next step you'll set the assessment rubric — what candidates must deliver
              and how AI will score their work.
            </p>

            <form onSubmit={goToStep2} className="mt-8 space-y-5">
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
                  <label htmlFor="location" className="mb-1.5 block text-sm font-medium text-[#1f2937]">Location</label>
                  <input
                    id="location"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full rounded-2xl border border-[#e5e7eb] bg-[#f8fafc] px-4 py-3 text-[15px] outline-none focus:border-[#84cc16] focus:ring-2 focus:ring-[#84cc16]/25"
                    placeholder="New York / Remote"
                  />
                </div>
                <div>
                  <label htmlFor="jobField" className="mb-1.5 block text-sm font-medium text-[#1f2937]">Field / niche</label>
                  <input
                    id="jobField"
                    value={jobField}
                    onChange={(e) => setJobField(e.target.value)}
                    className="w-full rounded-2xl border border-[#e5e7eb] bg-[#f8fafc] px-4 py-3 text-[15px] outline-none focus:border-[#84cc16] focus:ring-2 focus:ring-[#84cc16]/25"
                    placeholder="React, Python, Digital Marketing…"
                  />
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="emp" className="mb-1.5 block text-sm font-medium text-[#1f2937]">
                    Employment type <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="emp"
                    required
                    value={employmentType}
                    onChange={(e) => setEmploymentType(e.target.value as typeof employmentType)}
                    className="w-full rounded-2xl border border-[#e5e7eb] bg-[#f8fafc] px-4 py-3 text-[15px] outline-none focus:border-[#84cc16] focus:ring-2 focus:ring-[#84cc16]/25"
                  >
                    {EMPLOYMENT.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="arr" className="mb-1.5 block text-sm font-medium text-[#1f2937]">
                    Work arrangement <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="arr"
                    required
                    value={workArrangement}
                    onChange={(e) => setWorkArrangement(e.target.value as typeof workArrangement)}
                    className="w-full rounded-2xl border border-[#e5e7eb] bg-[#f8fafc] px-4 py-3 text-[15px] outline-none focus:border-[#84cc16] focus:ring-2 focus:ring-[#84cc16]/25"
                  >
                    {ARRANGEMENTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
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
                <p className="mt-1 text-xs text-[#6b7280]">Job expires automatically at this time.</p>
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
                  placeholder="What is the role, team, compensation, expectations…"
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
                  placeholder="What must candidates build or deliver? Format, constraints, deliverables…"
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
                <p className="mt-1 text-xs text-[#9ca3af]">PDF, DOC/DOCX, ZIP, or images — up to 3 files, 10MB each</p>
              </div>

              {message && (
                <p className={`rounded-2xl px-4 py-3 text-sm ${message.type === 'ok' ? 'bg-[#f7fee7] text-[#365314]' : 'bg-red-50 text-red-700'}`}>
                  {message.text}
                </p>
              )}

              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-2xl bg-[#84cc16] px-8 py-3.5 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(132,204,22,0.35)] hover:bg-[#65a30d]"
              >
                Next: Assessment rubric
                <ArrowRight className="h-4 w-4" aria-hidden />
              </button>
            </form>
          </div>
        )}

        {/* ── STEP 2: Assessment rubric ─────────────────────────────── */}
        {step === 2 && (
          <div className="space-y-5">
            {/* Guidance banner */}
            <div className="rounded-2xl border border-[#d9f99d] bg-[#f7fee7] p-5">
              <div className="flex gap-3">
                <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#65a30d]" aria-hidden />
                <div className="text-sm text-[#365314]">
                  <p className="font-semibold">Rubric guidelines — required reading</p>
                  <ul className="mt-2 list-disc space-y-1 pl-4">
                    <li>All question marks must sum to exactly <strong>100</strong>.</li>
                    <li>Write <strong>specific</strong> scoring criteria — what earns full marks, partial marks, and zero. The AI evaluates candidates strictly against these criteria.</li>
                    <li>Do not write vague criteria like "good understanding". Instead: "Full marks if candidate implements X, partial if Y is missing, zero if Z".</li>
                    <li>Each question should test a distinct, measurable deliverable.</li>
                  </ul>
                </div>
              </div>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
              {questions.map((q, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-[#e5e7eb] bg-white p-5 shadow-sm"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <span className="text-sm font-bold text-[#1f2937]">Question {q.order}</span>
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2">
                        <label className="text-xs font-medium text-[#6b7280]">Max marks</label>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          required
                          value={q.maxMarks || ''}
                          onChange={(e) => updateQuestion(idx, 'maxMarks', parseInt(e.target.value) || 0)}
                          className="w-20 rounded-xl border border-[#e5e7eb] bg-[#f8fafc] px-3 py-1.5 text-sm text-center outline-none focus:border-[#84cc16]"
                        />
                      </div>
                      {questions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeQuestion(idx)}
                          className="rounded-lg p-1.5 text-[#9ca3af] hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#6b7280]">
                        Question / deliverable <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        required
                        rows={3}
                        value={q.questionText}
                        onChange={(e) => updateQuestion(idx, 'questionText', e.target.value)}
                        className="w-full resize-y rounded-xl border border-[#e5e7eb] bg-[#f8fafc] px-3 py-2 text-sm outline-none focus:border-[#84cc16]"
                        placeholder="What must the candidate demonstrate or deliver for this question?"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#6b7280]">
                        Scoring criteria <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        required
                        rows={4}
                        value={q.scoringCriteria}
                        onChange={(e) => updateQuestion(idx, 'scoringCriteria', e.target.value)}
                        className="w-full resize-y rounded-xl border border-[#e5e7eb] bg-[#f8fafc] px-3 py-2 text-sm outline-none focus:border-[#84cc16]"
                        placeholder="Full marks if… Partial marks if… Zero if… (Be specific — AI uses this verbatim)"
                      />
                    </div>
                  </div>
                </div>
              ))}

              {/* Marks total indicator */}
              <div
                className={`flex items-center justify-between rounded-xl px-4 py-3 text-sm font-semibold ${
                  marksOk
                    ? 'bg-[#f7fee7] text-[#365314]'
                    : 'bg-amber-50 text-amber-800'
                }`}
              >
                <span>Total marks: {totalMarks} / 100</span>
                {!marksOk && (
                  <span className="flex items-center gap-1.5 text-xs">
                    <AlertCircle className="h-4 w-4" aria-hidden />
                    Must equal 100 to publish
                  </span>
                )}
              </div>

              {questions.length < 10 && (
                <button
                  type="button"
                  onClick={addQuestion}
                  className="inline-flex items-center gap-2 rounded-xl border border-dashed border-[#d9f99d] bg-[#f7fee7]/60 px-4 py-2.5 text-sm font-semibold text-[#65a30d] hover:bg-[#f7fee7]"
                >
                  <Plus className="h-4 w-4" aria-hidden />
                  Add question
                </button>
              )}

              {message && (
                <p className={`rounded-2xl px-4 py-3 text-sm ${message.type === 'ok' ? 'bg-[#f7fee7] text-[#365314]' : 'bg-red-50 text-red-700'}`}>
                  {message.text}
                </p>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => { setStep(1); setMessage(null); }}
                  className="rounded-2xl border border-[#e5e7eb] px-6 py-3.5 text-sm font-semibold text-[#6b7280] hover:bg-[#f9fafb]"
                >
                  ← Back
                </button>
                <button
                  type="submit"
                  disabled={submitting || !marksOk}
                  className="rounded-2xl bg-[#84cc16] px-8 py-3.5 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(132,204,22,0.35)] hover:bg-[#65a30d] disabled:opacity-50"
                >
                  {submitting ? 'Publishing…' : 'Publish job'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </RoleGuard>
  );
}
