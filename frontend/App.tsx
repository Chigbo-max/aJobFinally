import { useState } from 'react';
import { ArrowDownToLine, ArrowRight, BriefcaseBusiness, Check, Clock3, FileText, KeyRound, RefreshCw, ShieldAlert, X } from 'lucide-react';
import type { Dashboard } from './types';
import { Footer } from './components/Footer';
import { apiUrl } from './services/apiConfig';
import { useGetDashboardQuery } from './services/api';
import './liveDashboard.css';

export function App() {
  const [tokenDraft, setTokenDraft] = useState('');
  const [authToken, setAuthToken] = useState(sessionStorage.getItem('adminToken') || '');
  const [submissionsPage, setSubmissionsPage] = useState(1);
  const [loginError, setLoginError] = useState('');
  const { data, isLoading, isFetching, isError, error, refetch } = useGetDashboardQuery(submissionsPage, { skip: !authToken });
  const isUnauthorized = isError && 'status' in error && (error.status === 401 || error.status === 403);
  const submissionsStart = data?.submissions.length ? (data.submissionPagination.page - 1) * data.submissionPagination.limit + 1 : 0;
  const submissionsEnd = submissionsStart && data ? submissionsStart + data.submissions.length - 1 : 0;

  const signIn = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextToken = tokenDraft.trim();
    if (!nextToken) return;
    setLoginError('');
    try {
      const response = await fetch(apiUrl('dashboard'), { headers: { authorization: `Bearer ${nextToken}` } });
      const result = await response.json() as { message?: string };
      if (!response.ok) throw new Error(result.message || 'Could not verify admin access.');
      sessionStorage.setItem('adminToken', nextToken);
      setAuthToken(nextToken);
    } catch (signInError) {
      setLoginError(signInError instanceof Error ? signInError.message : 'Could not verify admin access.');
    }
  };

  const signOut = () => {
    sessionStorage.removeItem('adminToken');
    setAuthToken('');
    setTokenDraft('');
    setSubmissionsPage(1);
  };

  if (!authToken || isUnauthorized) return <AdminLogin onSubmit={signIn} token={tokenDraft} setToken={setTokenDraft} error={loginError} loading={isLoading} />;
  if (isLoading) return <div className="loading-screen"><RefreshCw /> Loading live operations data...</div>;
  if (isError || !data) return <div className="loading-screen"><X /> Could not load dashboard data. <button className="dashboard-retry" onClick={() => void refetch()}>Try again</button></div>;

  return <div className="app-shell live-dashboard">
    <aside className="sidebar">
      <a href="/" className="brand"><span className="brand-mark">a</span><span>ajobfinally</span></a>
      <div className={`agent-chip ${data.databaseConnected ? '' : 'offline-chip'}`}><span className="pulse-dot" /><span>{data.databaseConnected ? 'Live data connected' : 'Data unavailable'}</span></div>
      <nav className="nav" aria-label="Admin navigation">
        <p className="nav-label">Operations</p>
        <a className="nav-item active" href="/dashboard"><BriefcaseBusiness className="nav-icon" />Overview</a>
        <a className="nav-item" href="/admin"><FileText className="nav-icon" />Job posts</a>
        <a className="nav-item" href="/"><ArrowRight className="nav-icon" />Public intake</a>
      </nav>
      <div className="sidebar-bottom"><button className="nav-item" onClick={signOut}><KeyRound className="nav-icon" />Sign out</button><div className="profile-mini"><div className="avatar">A</div><div><strong>Admin</strong><small>Operations</small></div></div></div>
    </aside>
    <main className="main-content">
      <header className="topbar"><div className="breadcrumb">Operations <span>/</span> Overview</div><div className="top-actions"><button type="button" className={`icon-button ${isFetching ? 'is-refreshing' : ''}`} aria-label={isFetching ? 'Refreshing dashboard' : 'Refresh dashboard'} title={isFetching ? 'Refreshing dashboard' : 'Refresh dashboard'} disabled={isFetching} onClick={() => void refetch()}><RefreshCw /></button></div></header>
      <div className="page-wrap live-page-wrap">
        <section className="welcome-row"><div><p className="eyebrow">LIVE OPERATIONS</p><h1>Submission overview</h1><p className="subhead">Job listings and CV submissions received by your workflow.</p></div><button type="button" className={`outline-button ${isFetching ? 'is-refreshing' : ''}`} disabled={isFetching} onClick={() => void refetch()}><RefreshCw /> {isFetching ? 'Refreshing...' : 'Refresh data'}</button></section>
        {!data.databaseConnected && <section className="database-notice" role="status"><ShieldAlert /><div><strong>MongoDB Atlas is not connected</strong><p>Live totals and records appear here once MONGODB_URI is configured and the database connection is available.</p></div><a href="/admin">Manage job posts <ArrowRight /></a></section>}
        <section className="metrics-grid live-metrics" aria-label="Live activity summary">
          <LiveMetric label="CV submissions" value={data.databaseConnected ? data.metrics.submissions : null} icon={<FileText />} tone="blue" />
          <LiveMetric label="Active job roles" value={data.databaseConnected ? data.metrics.activeJobs : null} icon={<BriefcaseBusiness />} tone="indigo" />
          <LiveMetric label="Processing" value={data.databaseConnected ? data.metrics.processing : null} icon={<Clock3 />} tone="amber" />
          <LiveMetric label="Completed" value={data.databaseConnected ? data.metrics.completed : null} icon={<Check />} tone="green" />
          <LiveMetric label="Failed" value={data.databaseConnected ? data.metrics.failed : null} icon={<X />} tone="red" />
        </section>
        <div className="content-grid live-content-grid">
          <section className="jobs-section live-list-section">
            <div className="section-heading"><div><h2>Platform applications</h2><p>All applications, newest first</p></div><span className="live-list-count">{data.databaseConnected ? data.submissionPagination.total : '—'}</span></div>
            {!data.databaseConnected ? <EmptyState icon={<FileText />} title="Waiting for database connection" detail="Application records will appear here after Atlas connects." /> : data.submissions.length === 0 ? <EmptyState icon={<FileText />} title="No CV submissions yet" detail="New submissions will appear here after a visitor submits their CV." /> : <>
              <div className="live-record-list">{data.submissions.map((submission) => <article className="live-record" key={submission.id}><span className="record-icon"><FileText /></span><div className="record-main"><div className="record-heading"><strong>{submission.fullName}</strong><StatusBadge status={submission.status} /></div><p>{submission.email}</p><small>{submission.targetRole || 'No role listed'} · {formatDate(submission.createdAt)}</small></div><button className="record-reference" title={`Copy submission reference ${submission.id}`} aria-label="Copy submission reference" onClick={() => navigator.clipboard?.writeText(submission.id)}><ArrowDownToLine /></button></article>)}</div>
              {data.submissionPagination.totalPages > 1 && <nav className="dashboard-pagination" aria-label="Platform application pages">
                <span>Showing {submissionsStart}–{submissionsEnd} of {data.submissionPagination.total}</span>
                <div><button type="button" disabled={isFetching || data.submissionPagination.page <= 1} onClick={() => setSubmissionsPage((page) => page - 1)}>Previous</button><span>Page {data.submissionPagination.page} of {data.submissionPagination.totalPages}</span><button type="button" disabled={isFetching || data.submissionPagination.page >= data.submissionPagination.totalPages} onClick={() => setSubmissionsPage((page) => page + 1)}>Next</button></div>
              </nav>}
            </>}
          </section>
          <aside className="right-column live-right-column">
            <section className="activity-panel live-list-section"><div className="section-heading"><div><h2>Job roles</h2><p>Roles created by the admin</p></div><a className="text-button" href="/admin">Manage <ArrowRight /></a></div>
              {!data.databaseConnected ? <EmptyState icon={<BriefcaseBusiness />} title="Waiting for database connection" detail="Saved roles will appear here once Atlas is available." /> : data.jobs.length === 0 ? <EmptyState icon={<BriefcaseBusiness />} title="No job roles created" detail="Create the first role to make it available to visitors." action={<a href="/admin">Create a job role <ArrowRight /></a>} /> : <div className="live-record-list">{data.jobs.map((job) => <article className="live-record job-record" key={job.id}><span className="record-icon"><BriefcaseBusiness /></span><div className="record-main"><div className="record-heading"><strong>{job.title}</strong><StatusBadge status={job.active ? 'active' : 'paused'} /></div><p>{job.company}</p><small>{[job.location, job.employmentType].filter(Boolean).join(' · ')}</small></div></article>)}</div>}
            </section>
            <section className={`dashboard-sync-note ${isFetching ? 'is-refreshing' : ''}`}><RefreshCw /><span>{isFetching ? 'Refreshing data...' : `Last refreshed ${formatDate(data.updatedAt, true)}`}</span></section>
          </aside>
        </div>
        <Footer variant="admin" />
      </div>
    </main>
  </div>;
}

function AdminLogin({ onSubmit, token, setToken, error, loading }: { onSubmit: (event: React.FormEvent<HTMLFormElement>) => void; token: string; setToken: (token: string) => void; error: string; loading: boolean }) {
  return <main className="admin-login-page"><a className="admin-back-link" href="/"><ArrowRight /> Public CV intake</a><form className="admin-login" onSubmit={onSubmit}><span className="admin-login-icon"><KeyRound /></span><p className="admin-eyebrow">AJOBFINALLY / ADMIN</p><h1>Operations dashboard</h1><p>Sign in with the configured admin token to view submissions and job activity.</p><label className="admin-field">Admin token<input type="password" autoComplete="current-password" required value={token} onChange={(event) => setToken(event.target.value)} placeholder="Enter admin token" /></label>{error && <p className="admin-error" role="alert">{error}</p>}<button className="admin-primary-button" type="submit" disabled={loading}>{loading ? 'Checking...' : 'Continue'} <ArrowRight /></button></form></main>;
}

function LiveMetric({ label, value, icon, tone }: { label: string; value: number | null; icon: React.ReactNode; tone: string }) {
  return <article className="metric-card"><div className="metric-top"><span>{label}</span><span className={`metric-icon ${tone}`}>{icon}</span></div><strong>{value ?? '—'}</strong><div className="metric-foot">{value === null ? 'Awaiting database' : 'From saved records'}</div></article>;
}

function EmptyState({ icon, title, detail, action }: { icon: React.ReactNode; title: string; detail: string; action?: React.ReactNode }) {
  return <div className="live-empty"><span>{icon}</span><strong>{title}</strong><p>{detail}</p>{action && <div>{action}</div>}</div>;
}

function StatusBadge({ status }: { status: string }) {
  return <span className={`submission-status status-${status}`}>{status}</span>;
}

function formatDate(value: string, includeSeconds = false) {
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: includeSeconds ? 'medium' : 'short' });
}
