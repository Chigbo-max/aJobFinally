import { useEffect, useState } from 'react';
import { ArrowLeft, BarChart3, BriefcaseBusiness, Check, KeyRound, Plus, Power, RefreshCw, Trash2, UserRound, X } from 'lucide-react';
import { Header } from './components/Header';
import { apiUrl } from './services/apiConfig';
import './adminJobs.css';

type JobPost = {
  _id: string;
  title: string;
  company: string;
  description: string;
  location: string;
  employmentType: string;
  active: boolean;
  createdAt: string;
};

type JobForm = Pick<JobPost, 'title' | 'company' | 'description' | 'location' | 'employmentType'>;
const emptyForm: JobForm = { title: '', company: '', description: '', location: '', employmentType: 'Full-time' };

export function AdminJobsPage() {
  const [token, setToken] = useState(sessionStorage.getItem('adminToken') || '');
  const [tokenDraft, setTokenDraft] = useState('');
  const [jobs, setJobs] = useState<JobPost[]>([]);
  const [form, setForm] = useState<JobForm>(emptyForm);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadJobs = async (authToken: string) => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(apiUrl('admin/job-posts'), { headers: { authorization: `Bearer ${authToken}` } });
      const data = await response.json() as { jobs?: JobPost[]; message?: string };
      if (!response.ok) throw new Error(data.message || 'Could not load job posts.');
      setJobs(data.jobs || []);
      setToken(authToken);
    } catch (loadError) {
      if (loadError instanceof Error && (loadError.message.includes('Authentication') || loadError.message.includes('Admin access'))) {
        sessionStorage.removeItem('adminToken');
        setToken('');
      }
      setError(loadError instanceof Error ? loadError.message : 'Could not load job posts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) void loadJobs(token);
  }, []);

  const updateForm = (field: keyof JobForm, value: string) => setForm((current) => ({ ...current, [field]: value }));

  const createJob = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!event.currentTarget.reportValidity()) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch(apiUrl('admin/job-posts'), {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await response.json() as { job?: JobPost; message?: string };
      if (!response.ok) throw new Error(data.message || 'Could not create job post.');
      if (data.job) setJobs((current) => [data.job!, ...current]);
      setForm(emptyForm);
      setNotice('Job role published and available on the CV intake form.');
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Could not create job post.');
    } finally {
      setSaving(false);
    }
  };

  const toggleJob = async (job: JobPost) => {
    setError('');
    setNotice('');
    try {
      const response = await fetch(apiUrl(`admin/job-posts/${job._id}`), {
        method: 'PATCH',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ active: !job.active }),
      });
      const data = await response.json() as { job?: JobPost; message?: string };
      if (!response.ok || !data.job) throw new Error(data.message || 'Could not update this job post.');
      setJobs((current) => current.map((item) => item._id === job._id ? data.job! : item));
    } catch (toggleError) {
      setError(toggleError instanceof Error ? toggleError.message : 'Could not update this job post.');
    }
  };

  const deleteJob = async (job: JobPost) => {
    if (!window.confirm(`Permanently delete "${job.title}"? Existing applications keep their submission records.`)) return;
    setError('');
    setNotice('');
    try {
      const response = await fetch(apiUrl(`admin/job-posts/${job._id}`), { method: 'DELETE', headers: { authorization: `Bearer ${token}` } });
      const data = await response.json() as { message?: string };
      if (!response.ok) throw new Error(data.message || 'Could not delete this job post.');
      setJobs((current) => current.filter((item) => item._id !== job._id));
      setNotice('Job post deleted. Existing application records are unchanged.');
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Could not delete this job post.');
    }
  };

  const signOut = () => {
    sessionStorage.removeItem('adminToken');
    setToken('');
    setJobs([]);
  };

  if (!token) return <main className="admin-login-page">
    <a className="admin-back-link" href="/"><ArrowLeft /> Back to CV intake</a>
    <form className="admin-login" onSubmit={(event) => { event.preventDefault(); const nextToken = tokenDraft.trim(); if (!nextToken) return; sessionStorage.setItem('adminToken', nextToken); void loadJobs(nextToken); }}>
      <span className="admin-login-icon"><KeyRound /></span>
      <p className="admin-eyebrow">AJOBFINALLY / ADMIN</p>
      <h1>Job post management</h1>
      <p>Sign in with the configured admin token to create and manage roles.</p>
      <label className="admin-field">Admin token<input type="password" autoComplete="current-password" required value={tokenDraft} onChange={(event) => setTokenDraft(event.target.value)} placeholder="Enter admin token" /></label>
      {error && <p className="admin-error" role="alert">{error}</p>}
      <button className="admin-primary-button" type="submit" disabled={loading}>{loading ? 'Checking...' : 'Continue'} <ArrowLeft /></button>
    </form>
  </main>;

  return <div className="admin-page">
    <Header variant="admin"><div className="admin-header-actions"><span className="admin-status"><i /> Admin workspace</span><button className="admin-signout" onClick={signOut}>Sign out</button></div></Header>
    <main className="admin-content">
      <div className="admin-page-heading"><div><p className="admin-eyebrow">HIRING / ROLE CATALOG</p><h1>Job posts</h1><p>Create the roles candidates can select for CV screening.</p></div><div className="admin-heading-links"><a className="admin-preview-link" href="/dashboard">Application overview <BarChart3 /></a><a className="admin-preview-link" href="/admin/recruiters">Manage recruiters <UserRound /></a><a className="admin-preview-link" href="/">View public intake <ArrowLeft /></a></div></div>
      <div className="admin-columns">
        <section className="job-create-section">
          <div className="admin-section-title"><span className="admin-section-icon"><Plus /></span><div><h2>Create a job post</h2><p>Active roles appear in the candidate intake form.</p></div></div>
          <form className="job-create-form" onSubmit={createJob}>
            <label className="admin-field">Job title<input required minLength={2} maxLength={120} value={form.title} onChange={(event) => updateForm('title', event.target.value)} placeholder="e.g. Senior Product Designer" /></label>
            <label className="admin-field">Company<input required maxLength={120} value={form.company} onChange={(event) => updateForm('company', event.target.value)} placeholder="Company name" /></label>
            <label className="admin-field">Description<textarea required minLength={20} maxLength={10000} rows={6} value={form.description} onChange={(event) => updateForm('description', event.target.value)} placeholder="Responsibilities, requirements, and experience needed" /></label>
            <div className="admin-field-pair"><label className="admin-field">Location<input maxLength={120} value={form.location} onChange={(event) => updateForm('location', event.target.value)} placeholder="Remote, US" /></label><label className="admin-field">Employment<select value={form.employmentType} onChange={(event) => updateForm('employmentType', event.target.value)}><option>Full-time</option><option>Part-time</option><option>Contract</option><option>Temporary</option><option>Internship</option></select></label></div>
            {error && <p className="admin-error" role="alert">{error}</p>}
            {notice && <p className="admin-notice" role="status"><Check /> {notice}</p>}
            <button className="admin-primary-button" type="submit" disabled={saving}>{saving ? 'Publishing...' : 'Publish role'} <Plus /></button>
          </form>
        </section>
        <section className="job-list-section">
          <div className="admin-section-title"><span className="admin-section-icon"><BriefcaseBusiness /></span><div><h2>Created roles <span className="job-count">{jobs.length}</span></h2><p>Manage availability for candidate submissions.</p></div><button className="admin-refresh" onClick={() => void loadJobs(token)} aria-label="Refresh roles" title="Refresh"><RefreshCw /></button></div>
          {loading ? <div className="admin-empty">Loading job posts...</div> : jobs.length === 0 ? <div className="admin-empty">No roles created yet. Publish your first role to make it available to candidates.</div> : <div className="admin-job-list">{jobs.map((job) => <article className={`admin-job-row ${job.active ? '' : 'inactive'}`} key={job._id}><div className="admin-job-main"><div className="admin-job-title-line"><h3>{job.title}</h3><span className={`job-state ${job.active ? 'active' : ''}`}>{job.active ? 'Active' : 'Paused'}</span></div><p>{job.company}{job.location ? ` · ${job.location}` : ''} · {job.employmentType}</p><small>Posted {relativeTime(job.createdAt)} · {new Date(job.createdAt).toLocaleString()}</small></div><div className="job-row-actions"><button className="job-toggle-button" onClick={() => void toggleJob(job)} aria-label={`${job.active ? 'Pause' : 'Activate'} ${job.title}`} title={job.active ? 'Pause role' : 'Activate role'}><Power /></button><button className="job-delete-button" onClick={() => void deleteJob(job)} aria-label={`Delete ${job.title}`} title="Delete role"><Trash2 /></button></div></article>)}</div>}
        </section>
      </div>
    </main>
  </div>;
}

function relativeTime(value: string) {
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return 'date unavailable';
  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks} week${weeks === 1 ? '' : 's'} ago`;
  return new Date(timestamp).toLocaleDateString();
}