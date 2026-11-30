import { ArrowRight } from 'lucide-react';

type FooterVariant = 'public' | 'candidate' | 'admin';

export function Footer({ variant = 'public' }: { variant?: FooterVariant }) {
  if (variant === 'admin') {
    return <footer className="admin-operations-footer"><span>aJobFinally <b>·</b> Admin operations</span><span>Data source: MongoDB Atlas</span></footer>;
  }

  if (variant === 'candidate') {
    return <footer className="candidate-footer"><a className="public-brand" href="/"><span>a</span>JobFinally</a><span>Your career progress, in one place.</span><a href="/">Browse open roles <ArrowRight /></a></footer>;
  }

  return <footer className="public-jobs-footer"><a className="public-brand" href="/"><span>a</span>JobFinally</a><span>Find work that moves you.</span><a href="/candidate/login">Candidate portal</a></footer>;
}
