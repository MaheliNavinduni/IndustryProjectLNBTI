import { useTitle } from '../../../app/hooks.js';
import { Button } from '../../../components/Button.jsx';
import { PageBanner } from '../components/PageBanner.jsx';

const MOMENTS = [
  ['story-1', 'Two glasses of red wine beside a bowl of red berries and a bottle'],
  ['story-2', 'Red wine poured into a glass'],
  ['story-3', 'Wine in a glass under warm evening lights'],
];

export default function AboutPage() {
  useTitle('Our story');
  return (
    <>
      <PageBanner title="Our story" image="story" flip>A small business in Avissawella with four wines and the glasses to enjoy them.</PageBanner>
      <section className="container-page grid items-center gap-10 py-section lg:grid-cols-2 lg:gap-16">
        <div className="max-w-prose space-y-5 text-lg">
          <h2 className="text-3xl">We do not have a shop window</h2>
          <p>VINT Wine sells directly to people. Until now our customers found us on Instagram, Facebook and TikTok and ordered with a message.</p>
          <p>We answered every message ourselves, checked the stock in a book and sent the parcel with a courier. That worked well while we were very small.</p>
          <p>This website does the same job with less waiting. You see what is in stock, choose how to pay and follow your parcel until it arrives.</p>
        </div>
        <img src="/images/site/legacy.webp" alt="Red wine poured into a glass beside a dark bottle" loading="lazy" className="max-h-[42rem] w-full rounded-lg object-cover" />
      </section>
      <section className="bg-burgundy py-section text-on-dark">
        <div className="container-page grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <img src="/images/site/grapes.webp" alt="A glass of red wine, a bottle and grapes on a wooden table" loading="lazy" className="max-h-[32rem] w-full rounded-lg object-cover lg:order-2" />
          <div className="max-w-prose space-y-5 text-lg"><h2 className="text-3xl text-on-dark">From classic white to king coconut</h2><p className="text-on-dark/85">Classic Blanc is our white and Estate Grape is our red. Heritage Red is made with strawberry. Island King brings in a taste that everybody in Sri Lanka knows: king coconut.</p><p className="text-on-dark/85">We also sell five shapes of wine glass, because a good glass makes a simple evening special.</p><Button to="/shop?category=wines" variant="light" size="lg">See the wines</Button></div>
        </div>
      </section>
      <section className="container-page py-section">
        <h2 className="max-w-lg text-3xl">Made to be shared</h2>
        <ul className="mt-10 grid gap-4 sm:grid-cols-3 sm:gap-6">
          {MOMENTS.map(([image, alt]) => <li key={image} className="overflow-hidden rounded-lg"><img src={`/images/site/${image}.webp`} alt={alt} loading="lazy" className="aspect-[2/3] w-full object-cover" /></li>)}
        </ul>
      </section>
    </>
  );
}
