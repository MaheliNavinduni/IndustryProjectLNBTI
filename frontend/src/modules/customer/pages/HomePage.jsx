import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { useApi, useTitle } from '../../../app/hooks.js';
import { money } from '../../../lib/format.js';
import { Button } from '../../../components/Button.jsx';
import { Loaded } from '../../../components/states.jsx';
import { ProductImage } from '../components/product.jsx';
import { panelOf } from '../looks.js';

const Hero = () => (
  <section className="relative isolate overflow-hidden bg-[#140406] text-on-dark">
    <div className="absolute inset-y-0 right-0 -z-10 w-full lg:w-[58%]">
      <img src="/images/site/home.webp" alt="A bottle of VINT wine beside a glass of red wine" className="size-full object-cover object-[50%_30%] max-lg:opacity-45" fetchPriority="high" />
      <div className="absolute inset-0 bg-linear-to-t from-[#140406] via-[#140406]/35 to-transparent lg:bg-linear-to-r lg:via-[#140406]/25" />
    </div>
    <div className="container-page flex min-h-[min(40rem,82dvh)] flex-col justify-center py-16">
      <h1 className="max-w-[11ch] text-[clamp(3rem,7.5vw,6rem)] leading-[0.98] text-on-dark">Four wines, sent to your door</h1>
      <p className="mt-6 max-w-md text-lg text-on-dark/85">White, red, strawberry and king coconut. Order online from Avissawella, and follow your parcel anywhere in Sri Lanka.</p>
      <div className="mt-9 flex flex-wrap gap-3"><Button to="/shop?category=wines" variant="light" size="lg">Shop the wines</Button><Button to="/about" size="lg" className="border border-on-dark/40 bg-transparent hover:bg-white/10">Our story</Button></div>
    </div>
  </section>
);

/** The bottles stand on one shelf, the way they stand at home. */
const Shelf = ({ wines }) => (
  <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
    {wines.map((wine) => (
      <li key={wine.id}>
        <Link to={`/shop/${wine.slug}`} className="group block text-center">
          <span className={`flex h-80 items-end justify-center overflow-hidden rounded-md px-4 pt-8 sm:h-[28rem] ${panelOf(wine)}`}><ProductImage product={wine} className="h-full w-full object-bottom transition-transform duration-500 group-hover:-translate-y-2" /></span>
          <span className="mt-5 block font-serif text-xl font-bold text-burgundy group-hover:underline">{wine.name}</span>
          <span className="block text-sm text-muted">{wine.type}</span>
          <span className="mt-1.5 block font-bold">{money(wine.price)}{wine.promotion && <del className="ml-2 text-sm font-medium text-muted">{money(wine.listPrice)}</del>}</span>
        </Link>
      </li>
    ))}
  </ul>
);

/** Two large photos that lead into the two halves of the shop. */
const DOORS = [
  ['Four wines', 'White, red, strawberry and king coconut', '/shop?category=wines', 'collection', '30% 60%'],
  ['Five glasses', 'One shape for every kind of wine', '/shop?category=wine-glasses', 'glasses-row', '50% 60%'],
];
const Doors = () => (
  <section className="grid md:grid-cols-2" aria-label="Shop by category">
    {DOORS.map(([title, text, to, image, position]) => (
      <Link key={to} to={to} className="group relative flex min-h-72 items-end overflow-hidden bg-ink text-on-dark md:min-h-[26rem]">
        <img src={`/images/site/${image}.webp`} alt="" loading="lazy" className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" style={{ objectPosition: position }} />
        <span className="absolute inset-0 bg-linear-to-t from-ink/85 via-ink/20 to-transparent" />
        <span className="relative px-gutter py-9 lg:py-12"><span className="block font-serif text-3xl font-bold leading-tight">{title}</span><span className="mt-2 flex items-center gap-2 text-on-dark/90">{text}<ArrowRight size={18} aria-hidden className="transition-transform group-hover:translate-x-1" /></span></span>
      </Link>
    ))}
  </section>
);

const Glasses = ({ glasses }) => (
  <section className="bg-cream-deep py-section">
    <div className="container-page">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><h2 className="text-3xl">A glass for every wine</h2><p className="mt-3 max-w-lg text-muted">The shape changes how a wine smells and tastes. Every wine page suggests the glass that suits it.</p></div><Button to="/shop?category=wine-glasses" variant="secondary">All glasses</Button></div>
      <ul className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {glasses.map((glass) => (
          <li key={glass.id}><Link to={`/shop/${glass.slug}`} className="group block rounded-md bg-white p-5 text-center"><ProductImage product={glass} className="mx-auto h-60 transition-transform duration-500 group-hover:scale-105" /><span className="mt-4 block font-bold text-burgundy group-hover:underline">{glass.name.replace(' Wine Glass', '')}</span><span className="text-sm text-muted">{money(glass.price)}</span></Link></li>
        ))}
      </ul>
    </div>
  </section>
);

const STEPS = [
  ['Choose', 'Add wines and glasses to your cart. You only see what is really in stock.'],
  ['Pay your way', 'Cash on delivery, a bank transfer with a photo of the slip, or the online payment sandbox.'],
  ['Follow the order', 'See every step in your account, from confirmed to delivered, with the courier tracking number.'],
];

export default function HomePage() {
  useTitle('');
  const wines = useApi('/catalogue/products?featured=true&pageSize=4&sort=featured');
  const glasses = useApi('/catalogue/products?category=wine-glasses&pageSize=5');
  return (
    <>
      <Hero />
      <Doors />
      <section className="container-page py-section"><h2 className="mb-12 text-center text-3xl">The collection</h2><Loaded {...wines}>{(rows) => <Shelf wines={rows} />}</Loaded></section>
      {glasses.data?.length > 0 && <Glasses glasses={glasses.data} />}
      <section className="relative overflow-hidden bg-ink text-on-dark">
        <img src="/images/site/order.webp" alt="Four glasses of wine beside a candle" loading="lazy" className="h-72 w-full object-cover object-[60%_70%] sm:h-[30rem]" />
        <div className="absolute inset-x-0 top-0 h-72 bg-linear-to-t from-ink via-ink/20 to-transparent sm:h-[30rem]" />
        <div className="container-page relative -mt-16 pb-section sm:-mt-20">
          <h2 className="text-3xl text-on-dark">From our shelf to your table</h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">{STEPS.map(([title, text], index) => <li key={title} className="border-t-2 border-gold pt-5"><h3 className="text-xl text-on-dark">{index + 1}. {title}</h3><p className="mt-2 text-on-dark/80">{text}</p></li>)}</ol>
          <Link to="/faq" className="mt-8 inline-flex items-center gap-1.5 font-semibold underline decoration-on-dark/40 underline-offset-4 hover:decoration-on-dark">Delivery, payment and returns<ArrowRight size={16} aria-hidden /></Link>
        </div>
      </section>
    </>
  );
}
