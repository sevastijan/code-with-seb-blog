import Link from 'next/link';
import type { ReactNode } from 'react';
import { MarkHalves } from './Mark';

interface ButtonLook {
  children: ReactNode;
  kind?: 'primary' | 'secondary' | 'quiet';
  size?: 's' | 'm' | 'l';
  className?: string;
}

const classes = ({ kind = 'primary', size = 'm', className = '' }: ButtonLook) =>
  `button ${kind} ${size} ${className}`.trim();

/** Inside of a button: a label with the tile that locks, or between two brackets when it is quiet. */
function Face({ kind, children }: ButtonLook) {
  if (kind === 'quiet') {
    return (
      <>
        <i className="end left">
          <MarkHalves />
        </i>
        <span className="label">{children}</span>
        <i className="end right">
          <MarkHalves />
        </i>
      </>
    );
  }
  return (
    <>
      <span className="label">{children}</span>
      <i className="tile">
        <MarkHalves />
      </i>
    </>
  );
}

/** A link that looks like a button. Addresses outside the site open in a new tab. */
export function ButtonLink({ href, ...look }: ButtonLook & { href: string }) {
  const outside = /^https?:/.test(href);
  return (
    <Link
      href={href}
      className={classes(look)}
      {...(outside && { target: '_blank', rel: 'noopener' })}
    >
      <Face {...look} />
    </Link>
  );
}

/** A button that does something on the page. */
export function Button({ onClick, ...look }: ButtonLook & { onClick: () => void }) {
  return (
    <button type="button" className={classes(look)} onClick={onClick}>
      <Face {...look} />
    </button>
  );
}

/** The button that sends a form. Its tile moves while the form is being sent. */
export function SubmitButton({
  state,
  ...look
}: ButtonLook & { state: 'idle' | 'busy' | 'done' | 'error' | 'off' }) {
  return (
    <button
      type="submit"
      className={classes(look)}
      data-state={state === 'idle' ? undefined : state}
      aria-disabled={state === 'busy' || state === 'off'}
    >
      <Face {...look} />
    </button>
  );
}
