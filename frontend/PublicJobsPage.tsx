import { useEffect, useRef, useState } from 'react';
import { ArrowRight, BriefcaseBusiness, Check, Clock3, FileText, MapPin, Search, ShieldCheck, Upload, X } from 'lucide-react';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { apiUrl } from './services/apiConfig';
import './publicJobs.css';

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']);

type PublicJob = { _id: string; title: string; company: string; description: string; location: string; employmentType: string; createdAt: string };
type ApplicationReceipt = { email: string; submissionId: string; confirmationEmailStatus: 'pending' | 'sent' | 'failed' };

export function PublicJobsPage() {
  const [jobs, setJobs] = useState<PublicJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [selectedJob, setSelectedJob] = useState<PublicJob | null>(null);
  const [receipt, setReceipt] = useState<ApplicationReceipt | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(apiUrl('jobs/open'), { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json() as { jobs?: PublicJob[]; message?: string };
        if (!response.ok) throw new Error(data.message || 'Job postings are temporarily unavailable.');
        setJobs(data.jobs || []);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : 'Job postings are temporarily unavailable.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  const filteredJobs = jobs.filter((job) => `${job.title} ${job.company} ${job.location} ${job.description}`.toLowerCase().includes(query.trim().toLowerCase()));

  return <div className="public-jobs-page">
    <Header><nav><a href="#open-roles">Find a role</a><a href="/candidate/login">Candidate sign in <ArrowRight /></a></nav></Header>
    <main>
      <section className="jobs-intro"><div className="jobs-intro-copy"><p className="jobs-eyebrow"><i /> OPEN OPPORTUNITIES</p><h1>Find work that<br /><em>moves you.</em></h1><p>Choose a role that fits. Send your CV directly to the team reviewing it.</p><a className="browse-roles-link" href="#open-roles">Browse open roles <ArrowRight /></a></div><div className="jobs-intro-aside"><span className="intro-aside-index">AJF / CAREERS</span><p>One application.<br />A clearer next step.</p><span className="intro-aside-line" /></div></section>
      <section className="public-jobs-list" id="open-roles"><div className="jobs-list-heading"><div><p className="jobs-eyebrow">THE ROLE BOARD</p><h2>Open positions <span>{jobs.length}</span></h2></div><label className="job-search"><Search /><input aria-label="Search jobs" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search roles, companies, locations" /></label></div>
        {loading ? <div className="jobs-empty"><span className="jobs-empty-icon"><Clock3 /></span><strong>Loading open roles</strong><p>Getting the latest postings.</p></div> : loadError ? <div className="jobs-empty error"><span className="jobs-empty-icon"><X /></span><strong>Job postings unavailable</strong><p>{loadError}</p><a href="/admin">Admin job management <ArrowRight /></a></div> : filteredJobs.length === 0 ? <div className="jobs-empty"><span className="jobs-empty-icon"><BriefcaseBusiness /></span><strong>{jobs.length ? 'No matching roles' : 'No open roles right now'}</strong><p>{jobs.length ? 'Try another search.' : 'Check back soon for new opportunities.'}</p>{!jobs.length && <a href="/candidate/login">Already applied? Sign in <ArrowRight /></a>}</div> : <div className="public-job-list">{filteredJobs.map((job, index) => <article className="public-job" key={job._id}><span className="public-job-index">{String(index + 1).padStart(2, '0')}</span><div className="public-job-main"><p className="public-job-company">{job.company}</p><h3>{job.title}</h3><div className="public-job-meta"><span><MapPin />{job.location || 'Location not specified'}</span><span><BriefcaseBusiness />{job.employmentType}</span><span><Clock3 />{relativeTime(job.createdAt)}</span></div><p className="public-job-description">{job.description}</p></div><button className="apply-job-button" onClick={() => setSelectedJob(job)}>Apply with CV <ArrowRight /></button></article>)}</div>}
      </section>
      <section className="candidate-callout"><span className="candidate-callout-icon"><FileText /></span><div><strong>Already applied?</strong><p>Sign in to follow your application status and screening results.</p></div><a href="/candidate/login">Candidate sign in <ArrowRight /></a></section>
    </main>
    <Footer />
    {selectedJob && <ApplicationDialog job={selectedJob} onClose={() => setSelectedJob(null)} onSubmitted={(applicationReceipt) => { setSelectedJob(null); setReceipt(applicationReceipt); }} />}
    {receipt && <div className="submission-toast" role="status"><Check /><span>{receipt.confirmationEmailStatus === 'sent' ? `Application received. Check ${receipt.email} for confirmation and next steps. Reference: ${receipt.submissionId}` : receipt.confirmationEmailStatus === 'pending' ? `Application received. Your confirmation email will be sent to your mailbox. Save this reference: ${receipt.submissionId}` : `Application received, but the confirmation email could not be sent. Save this reference: ${receipt.submissionId}`}</span><button aria-label="Dismiss" onClick={() => setReceipt(null)}><X /></button></div>}
  </div>;
}

function ApplicationDialog({ job, onClose, onSubmitted }: { job: PublicJob; onClose: () => void; onSubmitted: (receipt: ApplicationReceipt) => void }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const chooseFile = (candidate?: File) => {
    setError('');
    if (!candidate) return;
    if (!ACCEPTED_TYPES.has(candidate.type)) return setError('Choose a PDF or DOCX file.');
    if (candidate.size > MAX_FILE_SIZE) return setError('Your CV must be 10 MB or smaller.');
    setFile(candidate);
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!event.currentTarget.reportValidity()) return;
    if (!file) return setError('Choose your CV before submitting.');
    setSubmitting(true);
    setError('');
    const body = new FormData();
    body.set('fullName', fullName);
    body.set('email', email);
    body.set('jobPostId', job._id);
    body.set('consent', String(consent));
    body.set('cv', file);
    try {
      const response = await fetch(apiUrl('cv-submissions'), { method: 'POST', body });
      const result = await response.json() as { message?: string; submissionId?: string; confirmationEmailSent?: boolean; confirmationEmailStatus?: ApplicationReceipt['confirmationEmailStatus'] };
      if (!response.ok) throw new Error(result.message || 'Could not submit your application.');
      if (!result.submissionId) throw new Error('Your application may have been received, but we could not retrieve its reference.');
      onSubmitted({
        email,
        submissionId: result.submissionId,
        confirmationEmailStatus: result.confirmationEmailStatus ?? (result.confirmationEmailSent ? 'sent' : 'failed'),
      });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Could not submit your application.');
    } finally { setSubmitting(false); }
  };

  return <div className="application-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="application-dialog" role="dialog" aria-modal="true" aria-labelledby="application-title"><header><div><p className="jobs-eyebrow">APPLICATION / {job.company}</p><h2 id="application-title">{job.title}</h2></div><button className="close-dialog" onClick={onClose} aria-label="Close application"><X /></button></header><form onSubmit={submit} noValidate><label className="apply-field">Full name<input required autoComplete="name" maxLength={120} value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Your name" /></label><label className="apply-field">Email address<input required type="email" autoComplete="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label><div className="apply-field"><span>Your CV <small>PDF OR DOCX · 10 MB MAX</small></span>{file ? <div className="apply-selected-file"><FileText /><span>{file.name} · {(file.size / (1024 * 1024)).toFixed(2)} MB</span><button type="button" onClick={() => { setFile(null); if (fileInput.current) fileInput.current.value = ''; }} aria-label="Remove CV"><X /></button></div> : <label className="apply-upload"><input ref={fileInput} type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(event) => chooseFile(event.target.files?.[0])} /><Upload /><span><strong>Choose your CV</strong><small>PDF or DOCX, up to 10 MB</small></span></label>}</div><label className="apply-consent"><input type="checkbox" required checked={consent} onChange={(event) => setConsent(event.target.checked)} /><span><Check /></span><span>I agree to have my CV processed for this role.</span></label>{error && <p className="apply-error" role="alert">{error}</p>}<button className="apply-submit" type="submit" disabled={submitting}>{submitting ? 'Sending application...' : 'Submit application'} <ArrowRight /></button><p className="apply-privacy"><ShieldCheck /> A confirmation email with tracking instructions will be sent after submission.</p></form></section></div>;
}

function relativeTime(value: string) {
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return 'Date unavailable';
  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
  if (minutes < 1) return 'Just posted';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}
