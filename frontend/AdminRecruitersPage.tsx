import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Clock3, KeyRound, Mail, Plus, Trash2, UserRound } from 'lucide-react';
import { Header } from './components/Header';
import { apiUrl } from './services/apiConfig';
import './adminJobs.css';

type Recruiter = { id: string; fullName: string; email: string; createdAt: string };
type RecruiterInvite = { _id: string; fullName: string; email: string; expiresAt: string };
type RecruiterAccess = { recruiters: Recruiter[]; invitations: RecruiterInvite[]; message?: string };

export function AdminRecruitersPage() {
  const [token, setToken] = useState(sessionStorage.getItem('adminToken') || '');
  const [tokenDraft, setTokenDraft] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [recruiters, setRecruiters] = useState<Recruiter[]>([]);
  const [invitations, setInvitations] = useState<RecruiterInvite[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadRecruiters = async (adminToken: string) => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(apiUrl('admin/recruiters'), { headers: { authorization: `Bearer ${adminToken}` } });
      const data = await response.json() as RecruiterAccess;
      if (!response.ok) throw new Error(data.message || 'Could not load recruiter access.');
      setRecruiters(data.recruiters);
      setInvitations(data.invitations);
      setToken(adminToken);
    } catch (loadError) {
      if (loadError instanceof Error && (loadError.message.includes('Authentication') || loadError.message.includes('Admin access'))) {
        sessionStorage.removeItem('adminToken');
        setToken('');
      }
      setError(loadError instanceof Error ? loadError.message : 'Could not load recruiter access.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) void loadRecruiters(token);
  }, []);

  const inviteRecruiter = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!event.currentTarget.reportValidity()) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch(apiUrl('admin/recruiters/invites'), {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ fullName, email }),
      });
      const data = await response.json() as { message?: string };
      if (!response.ok) throw new Error(data.message || 'Could not invite this recruiter.');
      setNotice(data.message || `Invitation sent to ${email}.`);
      setFullName('');
      setEmail('');
      await loadRecruiters(token);
    } catch (inviteError) {
      setError(inviteError instanceof Error ? inviteError.message : 'Could not invite this recruiter.');
    } finally {
      setSaving(false);
    }
  };

  const removeRecruiter = async (recruiter: Recruiter) => {
    if (!window.confirm(`Remove ${recruiter.fullName}'s recruiter access?`)) return;
    setError('');
    setNotice('');
    try {
      const response = await fetch(apiUrl(`admin/recruiters/${encodeURIComponent(recruiter.id)}`), {
        method: 'DELETE',
        headers: { authorization: `Bearer ${token}` },
      });
      const data = await response.json() as { message?: string };
      if (!response.ok) throw new Error(data.message || 'Could not remove this recruiter.');
      setNotice(data.message || 'Recruiter access removed.');
      setRecruiters((current) => current.filter((item) => item.id !== recruiter.id));
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : 'Could not remove this recruiter.');
    }
  };

  const signOut = () => {
    sessionStorage.removeItem('adminToken');
    setToken('');
    setRecruiters([]);
    setInvitations([]);
  };

  if (!token) return <main className="admin-login-page">
    <a className="admin-back-link" href="/admin"><ArrowLeft /> Back to job management</a>
    <form className="admin-login" onSubmit={(event) => {
      event.preventDefault();
      const nextToken = tokenDraft.trim();
      if (!nextToken) return;
      sessionStorage.setItem('adminToken', nextToken);
      void loadRecruiters(nextToken);
    }}>
      <span className="admin-login-icon"><KeyRound /></span>
      <p className="admin-eyebrow">AJOBFINALLY / ADMIN</p>
      <h1>Recruiter access</h1>
      <p>Sign in with the configured admin token to invite and manage recruiters.</p>
      <label className="admin-field">Admin token<input type="password" autoComplete="current-password" required value={tokenDraft} onChange={(event) => setTokenDraft(event.target.value)} placeholder="Enter admin token" /></label>
      {error && <p className="admin-error" role="alert">{error}</p>}
      <button className="admin-primary-button" type="submit" disabled={loading}>{loading ? 'Checking...' : 'Continue'} <ArrowLeft /></button>
    </form>
  </main>;

  return <div className="admin-page">
    <Header variant="admin"><div className="admin-header-actions"><span className="admin-status"><i /> Admin workspace</span><button className="admin-signout" onClick={signOut}>Sign out</button></div></Header>
    <main className="admin-content">
      <div className="admin-page-heading">
        <div><p className="admin-eyebrow">HIRING / ACCESS CONTROL</p><h1>Recruiters</h1><p>Invite trusted recruiters to sign in and submit applicant verdicts.</p></div>
        <a className="admin-preview-link" href="/admin">Manage job posts <ArrowLeft /></a>
      </div>
      {error && <p className="admin-error recruiter-admin-message" role="alert">{error}</p>}
      {notice && <p className="admin-notice recruiter-admin-message" role="status"><Check /> {notice}</p>}
      <div className="recruiter-admin-grid">
        <section className="job-create-section">
          <div className="admin-section-title"><span className="admin-section-icon"><Mail /></span><div><h2>Invite a recruiter</h2><p>They’ll receive a one-time password setup link.</p></div></div>
          <form className="job-create-form" onSubmit={inviteRecruiter}>
            <label className="admin-field">Full name<input required minLength={2} maxLength={120} value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Recruiter name" /></label>
            <label className="admin-field">Email address<input required type="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="recruiter@example.com" /></label>
            <p className="recruiter-invite-help">The invitation expires in 24 hours. Recruiters choose their own password; passwords are never emailed.</p>
            <button className="admin-primary-button" type="submit" disabled={saving}>{saving ? 'Sending invitation...' : 'Send invitation'} <Plus /></button>
          </form>
        </section>
        <section className="job-list-section">
          <div className="admin-section-title"><span className="admin-section-icon"><UserRound /></span><div><h2>Active recruiters <span className="job-count">{recruiters.length}</span></h2><p>Only these accounts can submit a verdict.</p></div></div>
          {loading ? <div className="admin-empty">Loading recruiter access...</div> : recruiters.length === 0 ? <div className="admin-empty">No recruiter accounts have been activated yet.</div> : <div className="admin-job-list">{recruiters.map((recruiter) => <article className="admin-job-row" key={recruiter.id}><div className="admin-job-main"><div className="admin-job-title-line"><h3>{recruiter.fullName}</h3></div><p>{recruiter.email}</p><small>Active since {new Date(recruiter.createdAt).toLocaleDateString()}</small></div><button className="job-delete-button" onClick={() => void removeRecruiter(recruiter)} aria-label={`Remove ${recruiter.fullName}`} title="Remove recruiter"><Trash2 /></button></article>)}</div>}
          <div className="admin-section-title recruiter-pending-title"><span className="admin-section-icon"><Clock3 /></span><div><h2>Pending invitations <span className="job-count">{invitations.length}</span></h2><p>Invitations expire after 24 hours.</p></div></div>
          {loading ? null : invitations.length === 0 ? <div className="admin-empty recruiter-pending-empty">No pending invitations.</div> : <div className="admin-job-list">{invitations.map((invite) => <article className="admin-job-row" key={invite._id}><div className="admin-job-main"><div className="admin-job-title-line"><h3>{invite.fullName}</h3><span className="job-state">Pending</span></div><p>{invite.email}</p><small>Expires {new Date(invite.expiresAt).toLocaleString()}</small></div></article>)}</div>}
        </section>
      </div>
    </main>
  </div>;
}
