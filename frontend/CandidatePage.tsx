import { useEffect, useState } from 'react';
import { ArrowRight, BriefcaseBusiness, Check, ChevronLeft, ChevronRight, Clock3, KeyRound, LogOut, RefreshCw, ShieldCheck, Trash2, UserRound } from 'lucide-react';
import './candidate.css';
import './candidateComponents.css';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { apiUrl } from './services/apiConfig';

type Mode = 'login' | 'register' | 'dashboard';
type CandidateSubmission = { id: string; targetRole: string; status: string; result?: Record<string, unknown>; error?: string; createdAt: string; processedAt?: string };
type CandidateDashboard = { candidate: { id: string; fullName: string; email: string }; submissions: CandidateSubmission[]; pagination: { page: number; limit: number; total: number; totalPages: number }; platform: { totalSubmissions: number; completedSubmissions: number; activeJobs: number } };

export function CandidatePage({ initialMode }: { initialMode: 'login' | 'register' }) {
  const queryToken = new URLSearchParams(window.location.search).get('token') || '';
  const [mode, setMode] = useState<Mode>(sessionStorage.getItem('candidateToken') ? 'dashboard' : initialMode);
  const [token, setToken] = useState(sessionStorage.getItem('candidateToken') || '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [dashboard, setDashboard] = useState<CandidateDashboard | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [dashboardError, setDashboardError] = useState('');
  const [dashboardNotice, setDashboardNotice] = useState('');
  const [deletingId, setDeletingId] = useState('');

  const loadDashboard = async (sessionToken: string, page = 1) => {
    setLoading(true);
    setDashboardError('');
    try {
      const response = await fetch(apiUrl(`candidate/dashboard?page=${page}`), { headers: { authorization: `Bearer ${sessionToken}` } });
      const data = await response.json() as CandidateDashboard & { message?: string };
      if (!response.ok) {
        if (response.status === 401) {
          sessionStorage.removeItem('candidateToken');
          setToken('');
          setDashboard(null);
          setMode('login');
          setError(data.message || 'Please sign in again.');
        } else {
          setDashboardError(data.message || 'Could not load your applications.');
          if (mode !== 'dashboard') setError(data.message || 'Could not load your dashboard.');
        }
        return;
      }
      setDashboard(data);
      setToken(sessionToken);
      setMode('dashboard');
      setError('');
    } catch (loadError) {
      const message = loadError instanceof Error ? loadError.message : 'Could not load your applications.';
      setDashboardError(message);
      if (mode !== 'dashboard') setError(message);
    } finally { setLoading(false); }
  };

  useEffect(() => {
    if (mode === 'dashboard' && token) void loadDashboard(token);
  }, []);

  const submitAuth = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    const registering = mode === 'register';
    try {
      const response = await fetch(apiUrl(`auth/${registering ? 'register' : 'login'}`), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(registering ? { inviteToken: queryToken, password } : { email, password }),
      });
      const data = await response.json() as { token?: string; message?: string };
      if (!response.ok || !data.token) throw new Error(data.message || 'Could not sign in.');
      sessionStorage.setItem('candidateToken', data.token);
      await loadDashboard(data.token);
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'Could not continue.');
      setLoading(false);
    }
  };

  const signOut = async () => {
    await fetch(apiUrl('auth/logout'), { method: 'POST', headers: { authorization: `Bearer ${token}` } }).catch(() => undefined);
    sessionStorage.removeItem('candidateToken');
    setToken('');
    setDashboard(null);
    setMode('login');
  };

  const deleteApplication = async (submission: CandidateSubmission) => {
    const activeWorkflowWarning = submission.status === 'queued' || submission.status === 'processing'
      ? ' Any screening already in progress will continue, but its result will no longer be saved in your portal.'
      : '';
    if (!window.confirm(`Permanently delete your application for ${submission.targetRole || 'this role'}?${activeWorkflowWarning}`)) return;
    setDeletingId(submission.id);
    setDashboardError('');
    setDashboardNotice('');
    try {
      const response = await fetch(apiUrl(`candidate/submissions/${encodeURIComponent(submission.id)}`), {
        method: 'DELETE',
        headers: { authorization: `Bearer ${token}` },
      });
      const result = await response.json() as { message?: string };
      if (!response.ok) throw new Error(result.message || 'Could not delete this application.');

      const currentPage = dashboard?.pagination.page ?? 1;
      const targetPage = dashboard && dashboard.submissions.length === 1 && currentPage > 1 ? currentPage - 1 : currentPage;
      setDashboardNotice(result.message || 'Application deleted.');
      await loadDashboard(token, targetPage);
    } catch (deleteError) {
      setDashboardError(deleteError instanceof Error ? deleteError.message : 'Could not delete this application.');
    } finally {
      setDeletingId('');
    }
  };

  if (mode === 'dashboard' && dashboard) return <div className="candidate-page">
    <Header variant="candidate"><button className="candidate-signout" onClick={signOut}><LogOut /> Sign out</button></Header>
    <main className="candidate-main">
      <div className="candidate-welcome">
        <div><p className="candidate-eyebrow">CANDIDATE PORTAL</p><h1>Welcome back, {dashboard.candidate.fullName.split(' ')[0]}.</h1><p>Your applications and screening progress, all in one place.</p></div>
        <button className="candidate-refresh" onClick={() => void loadDashboard(token, dashboard.pagination.page)} disabled={loading}><RefreshCw /> Refresh</button>
      </div>
      <section className="candidate-metrics">
        <CandidateMetric label="Your applications" value={dashboard.pagination.total} icon={<BriefcaseBusiness />} />
        <CandidateMetric label="Platform applications" value={dashboard.platform.totalSubmissions} icon={<UserRound />} />
        <CandidateMetric label="Completed screenings" value={dashboard.platform.completedSubmissions} icon={<Check />} />
        <CandidateMetric label="Open roles" value={dashboard.platform.activeJobs} icon={<Clock3 />} />
      </section>
      <section className="candidate-submissions">
        <div className="candidate-section-heading"><div><h2>Your applications</h2><p>Screening status and results</p></div><span>{dashboard.pagination.total}</span></div>
        {dashboardNotice && <p className="candidate-notice" role="status">{dashboardNotice}</p>}
        {dashboardError && <p className="candidate-auth-error" role="alert">{dashboardError}</p>}
        {dashboard.submissions.length === 0 ? <div className="candidate-empty"><BriefcaseBusiness /><strong>No applications linked yet</strong><p>When you apply with this email address, your applications will appear here.</p><a href="/">Browse open jobs <ArrowRight /></a></div> : <>
          <div className="candidate-application-list">{dashboard.submissions.map((submission) => <article className="candidate-application" key={submission.id}>
            <div className="candidate-app-top">
              <div><h3>{submission.targetRole || 'Application'}</h3><small>Applied {relativeDate(submission.createdAt)}</small></div>
              <div className="candidate-app-actions"><span className={`candidate-status status-${submission.status}`}>{submission.status}</span><button className="candidate-delete" type="button" disabled={Boolean(deletingId) || loading} onClick={() => void deleteApplication(submission)} aria-label={`Delete application for ${submission.targetRole || 'this role'}`} title="Delete application"><Trash2 /></button></div>
            </div>
            {submission.error && <p className="candidate-result-error">{submission.error}</p>}
            {submission.result && <div className="candidate-result"><h4>{submission.status === 'processing' ? 'Workflow update' : 'Screening results'}</h4><ResultFields value={submission.result} /></div>}
          </article>)}</div>
          {dashboard.pagination.totalPages > 1 && <nav className="candidate-pagination" aria-label="Application pages">
            <button type="button" disabled={loading || dashboard.pagination.page <= 1} onClick={() => void loadDashboard(token, dashboard.pagination.page - 1)}><ChevronLeft /> Previous</button>
            <span>Page {dashboard.pagination.page} of {dashboard.pagination.totalPages}</span>
            <button type="button" disabled={loading || dashboard.pagination.page >= dashboard.pagination.totalPages} onClick={() => void loadDashboard(token, dashboard.pagination.page + 1)}>Next <ChevronRight /></button>
          </nav>}
        </>}
      </section>
      <p className="candidate-email-note"><ShieldCheck /> Signed in as {dashboard.candidate.email}</p>
    </main>
    <Footer variant="candidate" />
  </div>;

  if (mode === 'dashboard') return <main className="candidate-auth-page"><div className="candidate-auth"><p className="candidate-eyebrow">CANDIDATE PORTAL</p><h1>{loading ? 'Loading your applications...' : 'Applications unavailable'}</h1>{dashboardError && <p className="candidate-auth-error" role="alert">{dashboardError}</p>}<button className="candidate-auth-submit" onClick={() => void loadDashboard(token)}>Try again <RefreshCw /></button></div></main>;

  return <div className="candidate-auth-page">
    <Header><nav><a href="/">Browse jobs <ArrowRight /></a></nav></Header>
    <main className="candidate-auth-layout">
      <form className="candidate-auth" onSubmit={submitAuth}><span className="candidate-auth-icon">{mode === 'register' ? <UserRound /> : <KeyRound />}</span><p className="candidate-eyebrow">CANDIDATE PORTAL / {mode === 'register' ? 'CREATE ACCOUNT' : 'SIGN IN'}</p><h1>{mode === 'register' ? 'Keep track of what’s next.' : 'Welcome back.'}</h1><p>{mode === 'register' ? 'This invitation is linked to the email address you applied with. Create a password to track your progress.' : 'Sign in to see your application history and latest screening results.'}</p>{mode === 'register' ? <label className="candidate-field">Invitation token<input required readOnly value={queryToken} placeholder="Open the link from your submission email" /></label> : <label className="candidate-field">Email address<input required type="email" autoComplete="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>}<label className="candidate-field">Password<input required type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={mode === 'register' ? 10 : 1} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === 'register' ? 'At least 10 characters' : 'Your password'} /></label>{error && <p className="candidate-auth-error" role="alert">{error}</p>}<button className="candidate-auth-submit" type="submit" disabled={loading || (mode === 'register' && !queryToken)}>{loading ? 'Please wait...' : mode === 'register' ? 'Create account' : 'Sign in'} <ArrowRight /></button><p className="candidate-switch">{mode === 'register' ? 'Already have an account?' : 'Applied for a role and received an invite?'} <button type="button" onClick={() => { setError(''); setMode(mode === 'register' ? 'login' : 'register'); }}>{mode === 'register' ? 'Sign in' : 'Create account'}</button></p></form>
    </main>
    <Footer variant="candidate" />
  </div>;
}

function CandidateMetric({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return <article className="candidate-metric"><div><span>{label}</span><strong>{value}</strong></div><i>{icon}</i></article>;
}

function ResultFields({ value }: { value: Record<string, unknown> }) {
  const entries = Object.entries(value);
  if (entries.length === 0) return <p className="candidate-result-empty">No details available.</p>;

  return <dl className="candidate-result-fields">{entries.map(([key, item]) => <div className="candidate-result-field" key={key}>
    <dt>{formatResultLabel(key)}</dt>
    <dd><ResultValue field={key} value={item} /></dd>
  </div>)}</dl>;
}

function ResultValue({ field, value }: { field: string; value: unknown }) {
  if (value === null) return <>—</>;
  if (Array.isArray(value)) {
    return value.length === 0 ? <>None</> : <ul className="candidate-result-list">{value.map((item, index) => <li key={index}>
      {isRecord(item) ? <ResultFields value={item} /> : <ResultValue field={field} value={item} />}
    </li>)}</ul>;
  }
  if (isRecord(value)) return <ResultFields value={value} />;
  if (typeof value === 'boolean') return <>{value ? 'Yes' : 'No'}</>;
  if (typeof value === 'string') return <>{field === 'stage' ? formatResultLabel(value).replace(/^Cv\b/, 'CV') : value}</>;
  return <>{String(value)}</>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function formatResultLabel(value: string) {
  return value.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function relativeDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'date unavailable' : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}
