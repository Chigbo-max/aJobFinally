import { useEffect, useState } from 'react';
import { ArrowRight, Check, LogOut, ShieldCheck, X } from 'lucide-react';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { apiUrl } from './services/apiConfig';
import './verdict.css';

type InterviewStatus = 'Completed' | 'No show';
type HiringVerdict = 'Hire' | 'Reject' | 'Hold';
type Recruiter = { id: string; fullName: string; email: string };
type Applicant = { id: string; name: string; email: string };
type AuthStatus = 'checking' | 'signedOut' | 'signedIn';

const submissionId = new URLSearchParams(window.location.search).get('id')?.trim() ?? '';
const applicantScore = new URLSearchParams(window.location.search).get('score')?.trim();

export function VerdictPage() {
  const [authStatus, setAuthStatus] = useState<AuthStatus>(sessionStorage.getItem('recruiterToken') ? 'checking' : 'signedOut');
  const [recruiter, setRecruiter] = useState<Recruiter | null>(null);
  const [applicant, setApplicant] = useState<Applicant | null>(null);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [interviewStatus, setInterviewStatus] = useState<InterviewStatus | ''>('');
  const [hiringVerdict, setHiringVerdict] = useState<HiringVerdict | ''>('');
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    if (!successMessage) return;
    const timer = window.setTimeout(() => setSuccessMessage(''), 4000);
    return () => window.clearTimeout(timer);
  }, [successMessage]);

  useEffect(() => {
    const token = sessionStorage.getItem('recruiterToken');
    if (!token) return;

    let active = true;
    const verifySession = async () => {
      try {
        const response = await fetch(apiUrl('recruiter/me'), { headers: { authorization: `Bearer ${token}` } });
        const result = await response.json() as { recruiter?: Recruiter; message?: string };
        if (!response.ok || !result.recruiter) {
          if (response.status === 401) sessionStorage.removeItem('recruiterToken');
          if (active) {
            setAuthStatus('signedOut');
            setError(response.status === 401 ? 'Your recruiter session has expired. Please sign in again.' : result.message || 'Could not verify recruiter access.');
          }
          return;
        }

        if (active) {
          setRecruiter(result.recruiter);
          setLoginEmail(result.recruiter.email);
          setAuthStatus('signedIn');
        }
        if (!submissionId) return;

        const applicantResponse = await fetch(apiUrl(`recruiter/verdict-applicants/${encodeURIComponent(submissionId)}`), {
          headers: { authorization: `Bearer ${token}` },
        });
        const applicantResult = await applicantResponse.json() as { applicant?: Applicant; message?: string };
        if (!applicantResponse.ok || !applicantResult.applicant) throw new Error(applicantResult.message || 'Could not load applicant details.');
        if (active) setApplicant(applicantResult.applicant);
      } catch (loadError) {
        if (active) {
          setAuthStatus('signedOut');
          setError(loadError instanceof Error ? loadError.message : 'Could not load recruiter access.');
        }
      }
    };

    void verifySession();
    return () => { active = false; };
  }, []);

  const signIn = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoginLoading(true);
    setError('');
    try {
      const response = await fetch(apiUrl('recruiter-auth/login'), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const result = await response.json() as { token?: string; recruiter?: Recruiter; message?: string };
      if (!response.ok || !result.token || !result.recruiter) throw new Error(result.message || 'Could not sign in.');
      sessionStorage.setItem('recruiterToken', result.token);
      setRecruiter(result.recruiter);
      setLoginPassword('');
      setAuthStatus('signedIn');
      if (!submissionId) throw new Error('This verdict link is missing its submission ID.');

      const applicantResponse = await fetch(apiUrl(`recruiter/verdict-applicants/${encodeURIComponent(submissionId)}`), {
        headers: { authorization: `Bearer ${result.token}` },
      });
      const applicantResult = await applicantResponse.json() as { applicant?: Applicant; message?: string };
      if (!applicantResponse.ok || !applicantResult.applicant) throw new Error(applicantResult.message || 'Could not load applicant details.');
      setApplicant(applicantResult.applicant);
    } catch (signInError) {
      setError(signInError instanceof Error ? signInError.message : 'Could not sign in.');
    } finally {
      setLoginLoading(false);
    }
  };

  const signOut = async () => {
    const token = sessionStorage.getItem('recruiterToken');
    if (token) {
      try {
        const response = await fetch(apiUrl('recruiter-auth/logout'), { method: 'POST', headers: { authorization: `Bearer ${token}` } });
        if (!response.ok && response.status !== 401) throw new Error('The server could not revoke the recruiter session.');
      } catch {
        setError('Could not contact the server to end your session. Your sign-in has been cleared from this browser.');
      }
    }
    sessionStorage.removeItem('recruiterToken');
    setRecruiter(null);
    setApplicant(null);
    setAuthStatus('signedOut');
  };

  const submitVerdict = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    const token = sessionStorage.getItem('recruiterToken');
    if (!token) {
      setAuthStatus('signedOut');
      setError('Please sign in again before submitting the verdict.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(apiUrl('recruiter/verdict'), {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          submissionId,
          ...(applicantScore ? { score: applicantScore } : {}),
          interviewStatus,
          hiringVerdict,
          decisionConfirmed: confirmed,
        }),
      });
      const result = await response.json() as { message?: string };
      if (!response.ok) {
        if (response.status === 401) {
          sessionStorage.removeItem('recruiterToken');
          setRecruiter(null);
          setApplicant(null);
          setAuthStatus('signedOut');
        }
        throw new Error(result.message || 'Could not submit the verdict.');
      }
      setSubmitted(true);
      setSuccessMessage('Verdict submitted successfully.');
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Could not submit the verdict.');
    } finally {
      setSubmitting(false);
    }
  };

  const missingSubmissionId = !submissionId;

  return <div className="verdict-page">
    <Header><nav>
      <a href="/">Public jobs <ArrowRight /></a>
      {recruiter && <button className="verdict-signout" onClick={() => void signOut()}><LogOut /> Sign out</button>}
    </nav></Header>
    <main className="verdict-main">
      <section className="verdict-card" aria-labelledby="verdict-title">
        <p className="verdict-eyebrow"><span /> RECRUITER DECISION</p>
        <h1 id="verdict-title">Applicant verdict</h1>
        {missingSubmissionId
          ? <p className="verdict-error" role="alert">This verdict link is missing the submission ID. Please open the complete link from your email or Slack.</p>
          : authStatus === 'checking'
            ? <p className="verdict-loading">Checking recruiter access...</p>
            : authStatus === 'signedOut'
              ? <SignInForm email={loginEmail} setEmail={setLoginEmail} password={loginPassword} setPassword={setLoginPassword} loading={loginLoading} error={error} onSubmit={signIn} />
              : applicant
                ? <>
                  <p className="verdict-applicant">Submitting verdict for <strong>{applicant.email} - {applicant.name}</strong></p>
                  <form className="verdict-form" onSubmit={submitVerdict}>
                    <label className="verdict-field">
                      Interview status
                      <select required value={interviewStatus} onChange={(event) => setInterviewStatus(event.target.value as InterviewStatus | '')}>
                        <option value="" disabled>Select interview status</option>
                        <option value="Completed">Completed</option>
                        <option value="No show">No show</option>
                      </select>
                    </label>
                    <label className="verdict-field">
                      Hiring verdict
                      <select required value={hiringVerdict} onChange={(event) => setHiringVerdict(event.target.value as HiringVerdict | '')}>
                        <option value="" disabled>Select hiring verdict</option>
                        <option value="Hire">Hire</option>
                        <option value="Reject">Reject</option>
                        <option value="Hold">Hold</option>
                      </select>
                    </label>
                    <label className="verdict-confirm">
                      <input required type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
                      <span className="verdict-check"><Check /></span>
                      <span>I confirm this decision is final</span>
                    </label>
                    {error && <p className="verdict-error" role="alert">{error}</p>}
                    <button className="verdict-submit" type="submit" disabled={submitting || submitted}>
                      {submitting ? 'Submitting verdict...' : submitted ? 'Verdict submitted' : 'Submit verdict'}
                      {submitted ? <Check /> : <ArrowRight />}
                    </button>
                    <p className="verdict-privacy"><ShieldCheck /> Your decision is sent through the secure recruiting workflow.</p>
                  </form>
                </>
                : <p className="verdict-loading">Loading applicant details...</p>}
        {authStatus === 'signedIn' && error && !applicant && <p className="verdict-error" role="alert">{error}</p>}
        {authStatus === 'signedIn' && error && applicant && !submitted && <p className="verdict-error" role="alert">{error}</p>}
      </section>
    </main>
    <Footer />
    {successMessage && <div className="verdict-toast" role="status" aria-live="polite">
      <Check />
      <span>{successMessage}</span>
      <button type="button" aria-label="Dismiss success message" onClick={() => setSuccessMessage('')}><X /></button>
    </div>}
  </div>;
}

function SignInForm({ email, setEmail, password, setPassword, loading, error, onSubmit }: {
  email: string;
  setEmail: (value: string) => void;
  password: string;
  setPassword: (value: string) => void;
  loading: boolean;
  error: string;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}) {
  return <form className="verdict-signin" onSubmit={onSubmit}>
    <p className="verdict-applicant">Sign in with your recruiter account to review this applicant and submit a decision.</p>
    <label className="verdict-field">Email address<input required type="email" autoComplete="username" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="recruiter@example.com" /></label>
    <label className="verdict-field">Password<input required type="password" autoComplete="current-password" maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" /></label>
    {error && <p className="verdict-error" role="alert">{error}</p>}
    <button className="verdict-submit" type="submit" disabled={loading}>{loading ? 'Signing in...' : 'Sign in to continue'} <ArrowRight /></button>
  </form>;
}
