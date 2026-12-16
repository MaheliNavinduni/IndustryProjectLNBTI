import { useSearchParams } from 'react-router';
import { useTitle } from '../../../app/hooks.js';
import { PageHeader, Tabs } from '../../../components/display.jsx';
import { CodesTab, PromotionsTab } from '../components/offers.jsx';
import { PricesTab } from '../components/PricesTab.jsx';

const TABS = { prices: ['Prices', PricesTab], promotions: ['Promotions', PromotionsTab], codes: ['Discount codes', CodesTab] };

export default function PromotionsPage() {
  useTitle('Prices and promotions');
  const [params, setParams] = useSearchParams();
  const tab = TABS[params.get('tab')] ? params.get('tab') : 'prices';
  const Content = TABS[tab][1];
  return (
    <>
      <PageHeader title="Prices and promotions" />
      <div className="mb-6"><Tabs label="Choose a list" value={tab} options={Object.entries(TABS).map(([value, [label]]) => ({ value, label }))} onChange={(value) => setParams({ tab: value })} /></div>
      <Content />
    </>
  );
}
