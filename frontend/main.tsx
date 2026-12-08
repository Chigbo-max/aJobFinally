import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { App } from './App';
import { AdminJobsPage } from './AdminJobsPage';
import { AdminRecruitersPage } from './AdminRecruitersPage';
import { CandidatePage } from './CandidatePage';
import { PublicJobsPage } from './PublicJobsPage';
import { RecruiterSetupPage } from './RecruiterSetupPage';
import { VerdictPage } from './VerdictPage';
import './app.css';
import { store } from './store';

const path = window.location.pathname;
const view = path.startsWith('/candidate/')
  ? <CandidatePage initialMode={path.endsWith('/register') ? 'register' : 'login'} />
  : path === '/recruiter/register'
    ? <RecruiterSetupPage />
  : path === '/verdict'
    ? <VerdictPage />
  : path === '/admin/recruiters'
    ? <AdminRecruitersPage />
  : path === '/admin'
    ? <AdminJobsPage />
    : path === '/dashboard'
      ? <Provider store={store}><App /></Provider>
      : <PublicJobsPage />;

createRoot(document.getElementById('root')!).render(<StrictMode>{view}</StrictMode>);
