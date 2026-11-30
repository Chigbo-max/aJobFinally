import type { ReactNode } from 'react';

type HeaderVariant = 'public' | 'candidate' | 'admin';

export function Header({ variant = 'public', children }: { variant?: HeaderVariant; children?: ReactNode }) {
  if (variant === 'admin') {
    return <header className="admin-header"><a className="admin-brand" href="/">a<span>JobFinally</span></a>{children}</header>;
  }

  const className = variant === 'candidate' ? 'candidate-header' : 'public-jobs-header';
  return <header className={className}><a className="public-brand" href="/" aria-label="aJobFinally home"><span>a</span>JobFinally</a>{children}</header>;
}
