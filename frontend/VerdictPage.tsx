import { useEffect, useState } from 'react';
import { ArrowRight, Check, ShieldCheck, X } from 'lucide-react';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import './verdict.css';

type InterviewStatus = 'Completed' | 'No show';
type HiringVerdict = 'Hire' | 'Reject' | 'Hold';

const webhookUrl = import.meta.env.VITE_N8N_VERDICT_WEBHOOK_URL?.trim();
const applicant = new URLSearchParams(window.location.search);
const applicantName = applicant.get('name')?.trim() ?? '';
const applicantEmail = applicant.get('email')?.trim() ?? '';
const applicantId = applicant.get('id')?.trim() ?? '';
const applicantScore = applicant.get('score')?.trim();
const hasApplicantDetails = Boolean(applicantName && applicantEmail && applicantId);

export function VerdictPage() {
  const [interviewStatus, setInterviewStatus] = useState<InterviewStatus | ''>('');
  const [hiringVerdict, setHiringVerdict] = useState<HiringVerdict | ''>('');
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    if (!successMessage) return;
    const timer = window.setTimeout(() => setSuccessMessage(''), 4000);
    return () => window.clearTimeout(timer);
  }, [successMessage]);

  const submitVerdict = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (!webhookUrl) {
      setError('Verdict submission is not configured. Please contact the site administrator.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: applicantName,
          email: applicantEmail,
          id: applicantId,
          ...(applicantScore ? { score: applicantScore } : {}),
          interviewStatus,
          hiringVerdict,
          decisionConfirmed: confirmed,
        }),
      });
      if (!response.ok) throw new Error(`The webhook returned an error (${response.status}).`);
      setSubmitted(true);
      setSuccessMessage('Verdict submitted successfully.');
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Could not submit the verdict.');
    } finally {
      setSubmitting(false);
    }
  };

  return <div className="verdict-page">
    <Header><nav><a href="/">Public jobs <ArrowRight /></a></nav></Header>
    <main className="verdict-main">
      <section className="verdict-card" aria-labelledby="verdict-title">
        <p className="verdict-eyebrow"><span /> RECRUITER DECISION</p>
        <h1 id="verdict-title">Applicant verdict</h1>
        {hasApplicantDetails
          ? <p className="verdict-applicant">Submitting verdict for <strong>{applicantEmail} - {applicantName}</strong></p>
          : <p className="verdict-error" role="alert">This link is missing the applicant's name, email, or submission ID. Please open the complete verdict link.</p>}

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
          {!webhookUrl && <p className="verdict-error" role="alert">Verdict submission is not configured. Please contact the site administrator.</p>}
          {error && <p className="verdict-error" role="alert">{error}</p>}
          <button className="verdict-submit" type="submit" disabled={!hasApplicantDetails || !webhookUrl || submitting || submitted}>
            {submitting ? 'Submitting verdict...' : submitted ? 'Verdict submitted' : 'Submit verdict'}
            {submitted ? <Check /> : <ArrowRight />}
          </button>
          <p className="verdict-privacy"><ShieldCheck /> Your decision will be sent securely to the recruiting workflow.</p>
        </form>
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
