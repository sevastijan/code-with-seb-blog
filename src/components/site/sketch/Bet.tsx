'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Button, ButtonLink } from '../Button';
import { Place } from '../stage/Place';

type Sign = '<' | '>';

interface Round {
  left: { name: string; value: string };
  right: { name: string; value: string };
  answer: Sign;
  why: string;
  href: string;
}

const ROUNDS: Round[] = [
  {
    left: { name: 'AI agents that refunded once', value: '14' },
    right: { name: 'AI agents that refunded twice', value: '46' },
    answer: '<',
    why: 'One 502 error, 60 runs. The first refund had gone through.',
    href: '/blog/idempotent-tools-ai-agents',
  },
  {
    left: { name: 'Requests moved to a model 20 times cheaper', value: '40%' },
    right: { name: 'Money saved', value: '6%' },
    answer: '>',
    why: 'The cheap requests were never the expensive part.',
    href: '/blog/llm-routing-cost-vs-accuracy',
  },
  {
    left: { name: 'Two servers on AWS', value: '$33' },
    right: { name: 'The network around them', value: '$171' },
    answer: '<',
    why: 'Per month, before the first request arrives.',
    href: '/blog/aws-hidden-costs-nat-gateway',
  },
];

/** The visitor bets which side of a real test was bigger, and the chrome bracket flies in as the answer. */
export function Bet() {
  const [index, setIndex] = useState(0);
  const [pick, setPick] = useState<Sign | null>(null);
  const [hits, setHits] = useState(0);
  const round = ROUNDS[index];

  /** Takes the bet and shows what the test measured. */
  const bet = (sign: Sign) => {
    setPick(sign);
    if (sign === round.answer) setHits(hits + 1);
  };
  /** Opens the next round, or the first one again after the last. */
  const next = () => {
    if (index === ROUNDS.length - 1) setHits(0);
    setIndex((index + 1) % ROUNDS.length);
    setPick(null);
  };
  const last = index === ROUNDS.length - 1;

  return (
    <section id="proof" className={`bet ${pick ? 'open' : ''}`}>
      <h2>Bet against my tests.</h2>
      <div className="duel">
        <p className="side">
          {round.left.name}
          <b>{pick && round.left.value}</b>
        </p>
        {pick ? (
          <div className="sign">
            <Place
              half={round.answer === '<' ? 'a' : 'b'}
              turn={round.answer === '<' ? 0.3 : -0.3}
            />
            <span className="visually-hidden">
              {round.answer === '<' ? 'is less than' : 'is more than'}
            </span>
          </div>
        ) : (
          <div className="signs">
            <button type="button" onClick={() => bet('<')} aria-label="Less than">
              <Place half="a" turn={0.3} />
            </button>
            <button type="button" onClick={() => bet('>')} aria-label="More than">
              <Place half="b" turn={-0.3} />
            </button>
          </div>
        )}
        <p className="side">
          {round.right.name}
          <b>{pick && round.right.value}</b>
        </p>
      </div>
      <div className="verdict" aria-live="polite">
        {pick ? (
          <>
            <div className="says">
              <Image src="/brand/seb.jpg" width={56} height={56} alt="Seb" />
              <p>
                <strong>
                  {pick === round.answer ? 'You called it.' : 'Nope.'}
                  {last && ` ${hits} of ${ROUNDS.length}.`}
                </strong>{' '}
                {round.why}
              </p>
            </div>
            <div className="go">
              <ButtonLink href={round.href}>See the test</ButtonLink>
              <Button kind="quiet" onClick={next}>
                {last ? 'Play again' : 'Next bet'}
              </Button>
            </div>
          </>
        ) : (
          <p className="hint">Pick the sign that belongs between them.</p>
        )}
      </div>
      <Link className="visually-hidden" href="/blog">
        All tests
      </Link>
    </section>
  );
}
