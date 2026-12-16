import { Link } from 'react-router';
import { useTitle } from '../../../app/hooks.js';
import { money } from '../../../lib/format.js';
import { PageBanner } from '../components/PageBanner.jsx';
import { useStore } from '../store.jsx';

function Question({ title, children }) {
  return (
    <details className="group border-b border-line py-5">
      <summary className="flex list-none items-center justify-between gap-4 font-serif text-lg font-bold text-burgundy [&::-webkit-details-marker]:hidden">{title}<span aria-hidden className="font-sans text-2xl font-normal text-gold transition-transform group-open:rotate-45">+</span></summary>
      <div className="mt-3 max-w-prose space-y-3">{children}</div>
    </details>
  );
}

export default function FaqPage() {
  useTitle('Questions');
  const { site } = useStore();
  const charges = site?.deliveryCharges ?? [];
  const fees = [...new Set(charges.map((row) => row.fee))].sort((a, b) => a - b);
  return (
    <>
    <PageBanner title="Questions" image="order" position="50% 70%">Not answered here? <Link to="/contact" className="font-semibold underline underline-offset-4">Write to us</Link>.</PageBanner>
    <div className="container-page grid items-start gap-12 py-section lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-16">
      <div className="-mt-5">
      <Question title="Who can order?">
        <p>You must be 21 or older. We ask for your date of birth when you create an account, and you confirm your age with every order.</p>
      </Question>
      <Question title="How much is delivery?">
        {fees.length === 1 ? <p>Delivery costs {money(fees[0])} to every district we serve.</p> : fees.length > 1 && (
          <ul className="grid gap-x-8 gap-y-1 sm:grid-cols-2">{charges.map((row) => <li key={row.district} className="flex justify-between border-b border-line py-1"><span>{row.district}</span><span className="tabular-nums">{money(row.fee)}</span></li>)}</ul>
        )}
        <p>The checkout shows the exact charge before you order.</p>
      </Question>
      <Question title="How can I pay?">
        <p>You can pay the courier in cash, or transfer the money to our bank account and upload a photo of the slip. We confirm the order after we have checked the slip.</p>
        <p>VINT Pay is an online payment sandbox for testing. It does not take real money and never asks for a card.</p>
      </Question>
      <Question title="My online payment failed. Did I lose my order?">
        <p>No. Open the order in your account. You can try again or choose another method, and the items stay reserved for you.</p>
      </Question>
      <Question title="Can I cancel an order?">
        <p>Yes, with one click on the order page until we confirm it. After that, please <Link to="/contact" className="link">contact us</Link>.</p>
      </Question>
      <Question title="Something arrived broken. What now?">
        <p>Send us a message with your order number and describe the damage. We will look for a solution together.</p>
      </Question>
      <Question title="Where is my parcel?">
        <p>Your account shows every step of the order. When we hand it to the courier, you will also see the tracking number.</p>
      </Question>
      </div>
      <img src="/images/site/story-1.webp" alt="" loading="lazy" className="hidden aspect-[3/4] w-full rounded-lg object-cover lg:sticky lg:top-24 lg:block" />
    </div>
    </>
  );
}
