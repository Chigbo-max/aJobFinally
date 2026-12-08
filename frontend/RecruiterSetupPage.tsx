import { useEffect, useState } from 'react';
import { ArrowRight, KeyRound, ShieldCheck } from 'lucide-react';
import { Header } from './components/Header';
import { apiUrl } from './services/apiConfig';
import './candidate.css';

const inviteToken = new URLSearchParams(window.location.search).get('token') || '';

export function RecruiterSetupPage() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(inviteToken ? '' : 'This invitation link is missing its setup token. Ask an admin to send a new invitation.');
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    if (inviteToken) window.history.replaceState(null, '', '/recruiter/register');
  }, []);

  const createAccount = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (!inviteToken) {
      setError('This invitation link is missing its setup token. Ask an admin to send a new invitation.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(apiUrl('recruiter-auth/accept-invite'), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ inviteToken, password }),
      });
      const result = await response.json() as { message?: string };
      if (!response.ok) throw new Error(result.message || 'Could not create your recruiter account.');
      setComplete(true);
    } catch (setupError) {
      setError(setupError instanceof Error ? setupError.message : 'Could not create your recruiter account.');
    } finally {
      setLoading(false);
    }
  };

  return <div className="candidate-auth-page">
    <Header><nav><a href="/">Public jobs <ArrowRight /></a></nav></Header>
    <main className="candidate-auth-layout">
      <form className="candidate-auth" onSubmit={createAccount}>
        <span className="candidate-auth-icon"><KeyRound /></span>
        <p className="candidate-eyebrow">RECRUITER PORTAL / ACCOUNT SETUP</p>
        <h1>{complete ? 'Account ready.' : 'Set your password.'}</h1>
        {complete
          ? <><p>Your recruiter account is ready. Open the verdict link from your email or Slack and sign in to continue.</p><p className="recruiter-setup-note"><ShieldCheck /> Your password was saved securely and was not sent by email.</p></>
          : <><p>Choose a password to activate your recruiter account. This one-time invitation expires after 24 hours.</p>
            <label className="candidate-field">Password<input required type="password" autoComplete="new-password" minLength={10} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 10 characters" /></label>
            <label className="candidate-field">Confirm password<input required type="password" autoComplete="new-password" minLength={10} maxLength={128} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Re-enter your password" /></label>
            {error && <p className="candidate-auth-error" role="alert">{error}</p>}
            <button className="candidate-auth-submit" type="submit" disabled={loading || !inviteToken}>{loading ? 'Setting up account...' : 'Create recruiter account'} <ArrowRight /></button>
          </>}
      </form>
    </main>
    <footer className="candidate-footer"><a className="public-brand" href="/"><span>a</span>JobFinally</a><span>Recruiter access</span></footer>
  </div>;
}
