import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { Ban, CircleCheck, CircleX, Clock, FlaskConical, TimerOff, Unplug } from 'lucide-react';
import { api } from '../../app/api.js';
import { useApi, useTitle } from '../../app/hooks.js';
import { money } from '../../lib/format.js';
import { Button } from '../../components/Button.jsx';
import { Details } from '../../components/display.jsx';
import { Alert, Loaded } from '../../components/states.jsx';

const OUTCOMES = [
  { value: 'SUCCESS', icon: CircleCheck, label: 'Approve the payment', text: 'The shop receives a signed message and marks the order as paid.' },
  { value: 'FAILED', icon: CircleX, label: 'Decline it', text: 'Like a bank that refuses the payment.' },
  { value: 'CANCELLED', icon: Ban, label: 'Cancel', text: 'Like a customer who changes their mind.' },
  { value: 'PENDING', icon: Clock, label: 'Keep it processing', text: 'The result is not known yet. You can settle it later.' },
  { value: 'TIMEOUT', icon: TimerOff, label: 'Let it time out', text: 'Like a customer who does nothing.' },
  { value: 'NETWORK_ERROR', icon: Unplug, label: 'Break the connection', text: 'The payment fails and the message to the shop is lost. The shop must ask for the result.' },
];
const CLOSED = { SUCCEEDED: 'This payment was already approved.', FAILED: 'This payment was already declined.', CANCELLED: 'This payment was cancelled.', EXPIRED: 'The time for this payment is over.' };

function Countdown({ until }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.round((new Date(until) - now) / 1000));
  return seconds ? <p className="text-sm text-muted">Time left: <span className="font-bold tabular-nums text-body">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span></p> : <p className="text-sm font-bold text-danger">The time is over.</p>;
}

function Session({ session, token }) {
  const [busy, setBusy] = useState(null);
  const [done, setDone] = useState(null);
  const [problem, setProblem] = useState('');
  const open = session.status === 'OPEN' || session.status === 'PROCESSING';

  const choose = async (outcome) => {
    setBusy(outcome);
    setProblem('');
    try { setDone(await api.post(`/vintpay/sessions/${token}/complete`, { outcome })); } catch (error) { setProblem(error.message); }
    setBusy(null);
  };
  useEffect(() => {
    if (!done) return undefined;
    const timer = setTimeout(() => window.location.assign(done.returnUrl), 3000);
    return () => clearTimeout(timer);
  }, [done]);

  if (done || !open) {
    return (
      <div className="space-y-5 py-4 text-center" role="status">
        <p className="font-serif text-2xl font-bold text-burgundy">{done?.message ?? CLOSED[session.status]}</p>
        <p className="text-muted">{done ? 'Taking you back to VINT Wine.' : 'Return to the shop to see the order.'}</p>
        <Button href={done?.returnUrl ?? session.returnUrl}>Return to VINT Wine</Button>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-sm text-muted">Amount</p><p className="font-serif text-3xl font-bold text-burgundy">{money(session.amount)}</p></div>
        {session.status === 'OPEN' && <Countdown until={session.expiresAt} />}
      </div>
      <Details className="rounded-sm bg-ivory p-4 sm:grid-cols-2" items={[['Shop', 'VINT Wine'], ['Shop reference', session.merchantRef], ['VINT Pay transaction', session.transactionId]]} />
      {problem && <Alert tone="danger">{problem}</Alert>}
      <div>
        <h2 className="text-xl">{session.status === 'PROCESSING' ? 'This payment is still processing. How should it end?' : 'What should happen to this payment?'}</h2>
        <ul className="mt-4 divide-y divide-line rounded-md border border-line">
          {OUTCOMES.filter(({ value }) => session.status === 'OPEN' || ['SUCCESS', 'FAILED'].includes(value)).map(({ value, icon: Icon, label, text }) => (
            <li key={value}>
              <button type="button" disabled={Boolean(busy)} aria-busy={busy === value} onClick={() => choose(value)} className="flex w-full items-start gap-4 px-4 py-3.5 text-left hover:bg-ivory-soft disabled:opacity-50">
                <Icon size={21} aria-hidden strokeWidth={1.7} className="mt-0.5 shrink-0 text-burgundy-bright" /><span><span className="block font-bold">{label}</span><span className="text-sm text-muted">{text}</span></span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function VintPayPage() {
  useTitle('VINT Pay sandbox');
  const { token } = useParams();
  const result = useApi(`/vintpay/sessions/${token}`);
  return (
    <main className="min-h-dvh bg-warm-gray/50 px-gutter py-8 sm:py-14">
      <div className="mx-auto max-w-xl overflow-hidden rounded-lg bg-white shadow-md">
        <header className="flex items-center justify-between gap-4 bg-ink px-6 py-4 text-on-dark"><h1 className="font-serif text-xl text-on-dark">VINT Pay</h1><span className="flex items-center gap-1.5 text-sm font-semibold"><FlaskConical size={16} aria-hidden />Payment sandbox</span></header>
        <div className="space-y-6 p-6 sm:p-8">
          <Alert tone="warning" title="This is a simulation">No real money is moved. This page never asks for a card number, a password or a bank account. If a page like this does, close it.</Alert>
          <Loaded {...result}>{(session) => <Session session={session} token={token} />}</Loaded>
        </div>
      </div>
    </main>
  );
}
