import { useId, useState } from 'react';
import { Activity, ArrowUpRight, Check, Fingerprint, GitBranch, Layers3, ReceiptText, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Twin } from '../../types';
import { money } from '../../utils/format';
import './analytics.css';

type Pattern = { categoryId: string; receipts: number; spending: number };
type Association = { intent: string; productId: number; productName: string; observations: number; source: string };
export type AnalyticsProfile = Twin & {
  observedPatterns?: Pattern[];
  associations?: Association[];
  coPurchases?: { productId: number; pairedProductId: number; receipts: number }[];
  learning?: { status: string };
};
type Category = { id: string; label: string; signals: number; spending: number; products: string[] };
const names: Record<string, string> = { milk: 'Milk & dairy', cola: 'Drinks', bread: 'Bakery', frankfurter: 'Sausages', cheese: 'Cheese', sour_cream: 'Sour cream', 'sour-cream': 'Sour cream', cold_cuts: 'Deli favorites', 'cold-cuts': 'Deli favorites', candy: 'Sweet treats', christmas_candy: 'Seasonal treats', fruit: 'Fruit', vegetables: 'Vegetables', eggs: 'Eggs', other: 'Everyday essentials' };
const colors = ['#bfdbfe', '#a8bbdc', '#e8b99c', '#c2b5ee', '#8cc8d8', '#e5d78c'];
const example: Category[] = [
  { id: 'milk', label: 'Milk & dairy', signals: 18, spending: 7200, products: ['Mizo UHT 2.8% · 1 L', 'A familiar breakfast staple'] },
  { id: 'cola', label: 'Drinks', signals: 12, spending: 5900, products: ['Pepsi Zero · 2 L', 'A recurring brand choice'] },
  { id: 'bread', label: 'Bakery', signals: 10, spending: 4400, products: ['Sliced bread · 500 g', 'A preferred package size'] },
  { id: 'cheese', label: 'Cheese', signals: 8, spending: 6200, products: ['Gouda · 250 g', 'A product-type preference'] },
  { id: 'fruit', label: 'Fruit', signals: 6, spending: 3800, products: ['Apples · 1 kg', 'A flexible brand choice'] },
  { id: 'candy', label: 'Sweet treats', signals: 4, spending: 2100, products: ['Dark chocolate · 100 g', 'An occasional addition'] },
];
export function categorySignals(profile: AnalyticsProfile): Category[] {
  const groups = new Map<string, Category>();
  const get = (id: string) => {
    if (!groups.has(id)) groups.set(id, { id, label: names[id] || id.replaceAll(/[_-]/g, ' '), signals: 0, spending: 0, products: [] });
    return groups.get(id)!;
  };
  // One product may have both explicit and inferred records. Count its receipt evidence once.
  const products = new Map<number, Twin['preferences'][number]>();
  for (const p of profile.preferences) {
    if (!products.has(p.productId) || Number(p.observationCount) > Number(products.get(p.productId)!.observationCount)) products.set(p.productId, p);
  }
  for (const p of products.values()) {
    const group = get(p.categoryId);
    group.signals += Math.max(0, Number(p.observationCount) || 0);
    group.products.push(p.productName);
  }
  for (const p of profile.observedPatterns || []) get(p.categoryId).spending += Math.max(0, Number(p.spending) || 0);
  return [...groups.values()].sort((a, b) => b.signals - a.signals || b.spending - a.spending || a.label.localeCompare(b.label));
}
function SignatureMap({ categories, selected, onSelect, demo }: { categories: Category[]; selected: string; onSelect: (id: string) => void; demo: boolean }) {
  const gradient = useId();
  const shown = categories.slice(0, 6);
  const positions = [[174, 87], [393, 87], [455, 205], [393, 320], [174, 320], [113, 205]];
  const current = shown.find(c => c.id === selected) || shown[0];
  return <article className="ta-map ta-card">
    <div className="ta-card-heading"><div><span className="ta-overline">PREFERENCE INTELLIGENCE</span><h3>The preference graph.</h3></div><GitBranch size={19} aria-hidden="true" /></div>
    <svg className="ta-network" viewBox="0 0 568 410" role="img" aria-label={`${demo ? 'Illustrative' : 'Your'} preference map: ${shown.map(c => c.label).join(', ') || 'waiting for your first preference'}`}>
      <defs><radialGradient id={gradient}><stop stopColor="#82a2d8" stopOpacity=".23"/><stop offset="1" stopColor="#82a2d8" stopOpacity="0"/></radialGradient></defs>
      <circle cx="284" cy="205" r="200" fill={`url(#${gradient})`}/>
      {[77, 134, 184].map(r => <circle key={r} cx="284" cy="205" r={r} className="ta-orbit"/>)}
      {shown.map((c, i) => { const [x, y] = positions[i]; const active = c.id === current?.id; return <g key={c.id}>
        <path d={`M284 205 Q${(x + 284) / 2 + 25} ${(y + 205) / 2 - 25} ${x} ${y}`} className={`ta-edge ${active ? 'active' : ''}`}/>
        {[0, 1, 2].map(n => { const angle = (i * 60 + n * 23) * Math.PI / 180; const px = x + Math.cos(angle) * 43, py = y + Math.sin(angle) * 43; return <g key={n}><line x1={x} y1={y} x2={px} y2={py} className="ta-leaf-edge"/><circle cx={px} cy={py} r={n === 0 ? 4 : 2} fill={colors[i]} opacity=".55"/></g>; })}
        <circle cx={x} cy={y} r={active ? 25 : 19} fill="#25334b" stroke={colors[i]} strokeOpacity={active ? 1 : .45}/>
        <circle cx={x} cy={y} r="5" fill={colors[i]}/>
        <text x={x} y={y + 43} textAnchor="middle" fill="#e5ebf5" className="ta-node-label">{c.label}</text>
      </g>; })}
      <circle cx="284" cy="205" r="56" fill="#bfdbfe" fillOpacity=".06" stroke="#bfdbfe" strokeOpacity=".35"/>
      <circle cx="284" cy="205" r="45" fill="#bfdbfe"/>
      <text x="284" y="200" textAnchor="middle" className="ta-core-label">YOUR</text><text x="284" y="219" textAnchor="middle" className="ta-core-name">TWIN</text>
      <circle cx="284" cy="21" r="3" fill="#bfdbfe" className="ta-orbit-dot"/>
    </svg>
    <div className="ta-category-controls" aria-label="Explore preference categories">{shown.map((c, i) => <button key={c.id} aria-pressed={c.id === current?.id} onClick={() => onSelect(c.id)}><i style={{ background: colors[i] }}/>{c.label}</button>)}</div>
    <div className="ta-map-insight"><Fingerprint size={22} aria-hidden="true"/><div><strong>{current ? current.products[0] || current.label : 'Awaiting first signal'}</strong><p>{current ? `${current.signals} purchase signals · ${demo ? 'sample data' : 'observed evidence'}` : 'Confirmed purchases and declared preferences build the graph.'}</p></div></div>
    <p className="ta-map-footnote">Conceptual graph · decorative satellites · select a category</p>
  </article>;
}
export default function TwinAnalytics({ profile }: { profile: AnalyticsProfile }) {
  const actual = categorySignals(profile);
  const [mode, setMode] = useState<'actual' | 'example'>(() => actual.length ? 'actual' : 'example');
  const [measure, setMeasure] = useState<'signals' | 'spending'>('signals');
  const [selected, setSelected] = useState('');
  const demo = mode === 'example', categories = demo ? example : actual;
  const visible = categories.slice(0, 6);
  const values = visible.map(c => measure === 'signals' ? c.signals : c.spending);
  const max = Math.max(1, ...values), sum = values.reduce((a, b) => a + b, 0);
  const explicit = profile.preferences.filter(p => p.source === 'EXPLICIT').length;
  const inferred = profile.preferences.length - explicit;
  const observed = demo ? 34 : inferred, saved = demo ? 12 : explicit;
  const total = observed + saved;
  const pct = total ? Math.round(observed / total * 100) : 0;
  const pairs = profile.coPurchases?.length || 0;
  const associations = profile.associations || [];
  const exampleAssociations = [ { intent: 'tej', productName: 'Mizo UHT 2.8% · 1 L', source: 'INFERRED', observations: 12 }, { intent: 'kóla', productName: 'Pepsi Zero · 2 L', source: 'EXPLICIT', observations: 0 }, { intent: 'kenyér', productName: 'Sliced bread · 500 g', source: 'INFERRED', observations: 8 } ];
  const links = demo ? exampleAssociations : associations.slice(0, 3);
  const busy = ['PENDING', 'RUNNING'].includes(profile.learning?.status || '');
  return <section className="twin-analytics" aria-label="Digital Twin statistics">
    <div className="ta-heading"><div><span className="ta-overline"><Activity size={14} aria-hidden="true"/> DIGITAL TWIN / INTELLIGENCE</span><h2>Behavior becomes intelligence.</h2><p>Transactions. Intent. Preference.</p></div><span className="ta-live"><i/> Account snapshot</span></div>
    <div className="ta-metrics" aria-label="Actual profile statistics">
      {[{ value: profile.summary.receiptCount, label: 'Confirmed receipts', note: 'Confirmed transactions', icon: ReceiptText }, { value: new Set(profile.preferences.map(p => p.productId)).size, label: 'Mapped products', note: 'Distinct preferred products', icon: Fingerprint }, { value: actual.length, label: 'Category coverage', note: 'Represented in this profile', icon: Layers3 }, { value: money(profile.summary.averageSpending), label: 'Average basket', note: 'Confirmed receipt value', icon: Activity }].map(({ value, label, note, icon: Icon }) => <div className="ta-metric" key={label}><div><span>{label}</span><Icon size={16} aria-hidden="true"/></div><strong>{value}</strong><small>{note}</small></div>)}
    </div>
    <div className="ta-mode-row"><div><strong>{demo ? 'Sample intelligence model' : 'Individual preference model'}</strong><p>{demo ? 'Illustrative charts · account metrics above are real.' : 'Observed purchases + declared preferences.'}</p></div><div className="ta-segment" aria-label="Analytics data source"><button aria-pressed={!demo} onClick={() => setMode('actual')}>Account data</button><button aria-pressed={demo} onClick={() => setMode('example')}><Sparkles size={13}/> Sample dataset</button></div></div>
    <div className="ta-main-grid">
      <SignatureMap categories={categories} selected={selected} onSelect={setSelected} demo={demo}/>
      <article className="ta-distribution ta-card"><div className="ta-card-heading"><div><span className="ta-overline">PURCHASE SIGNATURE</span><h3>Category fingerprint.</h3></div><span className={`ta-tag ${demo ? 'example' : ''}`}>{demo ? 'Illustrative' : 'Observed'}</span></div>
        <div className="ta-measure" aria-label="Category chart measure"><button aria-pressed={measure === 'signals'} onClick={() => setMeasure('signals')}>Receipt signals</button><button aria-pressed={measure === 'spending'} onClick={() => setMeasure('spending')}>Recorded spend</button></div>
        <div className="ta-distribution-total"><strong>{measure === 'signals' ? sum.toLocaleString() : money(sum)}</strong><span>{measure === 'signals' ? 'purchase signals shown' : 'recorded category spend'}</span></div>
        <div className="ta-bars" role={visible.length ? 'img' : undefined} aria-label={visible.length ? `${demo ? 'Example' : 'Actual'} category ${measure}: ${visible.map((c, i) => `${c.label} ${measure === 'signals' ? values[i] : money(values[i])}`).join(', ')}` : undefined}>
          {visible.map((c, i) => <div className="ta-bar" key={c.id}><div><span>{c.label}</span><strong>{measure === 'signals' ? values[i] : money(values[i])}</strong></div><div className="ta-track"><span style={{ width: `${values[i] / max * 100}%`, background: colors[i] }}/></div></div>)}
          {!visible.length && <div className="ta-empty"><Layers3 size={28}/><strong>No purchase signals yet.</strong><p>Confirmed receipts populate this view.</p><button onClick={() => setMode('example')}>Explore sample data <ArrowUpRight size={14}/></button></div>}
        </div>
        <p className="ta-note">{demo ? 'Sample dataset · illustrative values' : measure === 'spending' ? 'Up to 30 retained product patterns · partial spend' : 'Product–receipt observations · top six categories'}</p>
      </article>
    </div>
    <div className="ta-bottom-grid">
      <article className="ta-card ta-composition"><span className="ta-overline">SIGNAL PROVENANCE</span><h3>Observed + declared.</h3><div className="ta-composition-body"><div className="ta-donut" style={{ background: total ? `conic-gradient(#354869 0 ${pct}%, #a0b6db ${pct}% 100%)` : '#e5e8ec' }} role="img" aria-label={`${demo ? 'Example' : 'Actual'} preference records: ${observed} observed, ${saved} explicitly saved`}><div><strong>{total}</strong><span>{demo ? 'samples' : 'records'}</span></div></div><div className="ta-donut-key"><span><i/> Observed <b>{observed}</b></span><span><i/> Declared <b>{saved}</b></span></div></div><p className="ta-note">{demo ? 'Illustrative distribution' : 'Preference records · declared choices take priority'}</p></article>
      <article className="ta-card ta-associations"><span className="ta-overline">INTENT RESOLUTION</span><h3>From intent to product.</h3><div>{links.length ? links.map((a, i) => <div className="ta-association" key={`${a.intent}-${i}`}><span>“{a.intent}”</span><ArrowUpRight size={16}/><div><strong>{a.productName}</strong><small>{a.source === 'EXPLICIT' ? 'Declared preference' : `${a.observations} receipt observations`}</small></div></div>) : <p className="ta-note">Associations emerge from confirmed purchases and declared intent.</p>}</div><p className="ta-note">{demo ? 'Sample associations' : `${pairs} recurring product pairs in this snapshot`}</p></article>
      <article className="ta-card ta-learning"><span className="ta-overline">CONTINUOUS ENRICHMENT</span><h3>A compounding model.</h3><ol>{[{ title: 'Capture', text: 'Reviewed transactions' }, { title: 'Connect', text: 'Product + intent associations' }, { title: 'Personalize', text: 'Preference-aware recommendations' }].map((step, i) => <li key={step.title}><span>{i === 0 ? <Check size={13}/> : i + 1}</span><div><strong>{step.title}</strong><p>{step.text}</p></div></li>)}</ol><div className="ta-learning-status"><i/>{busy ? 'Enrichment in progress' : profile.learning?.status === 'FAILED' ? 'AI enrichment needs retry' : profile.summary.receiptCount ? 'Ready for new observations' : 'Awaiting first transaction'}</div><Link to="/receipts/new">Add receipt <ArrowUpRight size={15}/></Link></article>
    </div>
  </section>;
}
