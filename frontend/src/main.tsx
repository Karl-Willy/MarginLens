import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

type Totals = {revenue: number; variable_cost: number; contribution: number; margin_pct: number | null; units: number};
type Product = Totals & {name: string; revenue_share_pct: number | null; margin_change_pp: number | null};
type Dashboard = {
  month: string; months: string[]; totals: Totals; previous_month: string | null;
  previous: Totals | null; trend: (Totals & {month: string})[]; products: Product[];
};
const locale = 'en-GB';
const integer = new Intl.NumberFormat(locale);
const money = (value: number) => integer.format(value) + ' kr';
const percent = (value: number | null) => value === null ? '—' : value.toFixed(1) + '%';
const change = (value: number | null, unit: string) => value === null ? 'No prior period' : (value > 0 ? '+' : '') + value.toFixed(1) + unit;
const diff = (a: number | null, b: number | null) => a === null || b === null ? null : a - b;
const growth = (a: number, b?: number) => b ? 100 * (a - b) / b : null;
function monthLabel(month: string, style: 'short' | 'long' = 'long') {
  return new Intl.DateTimeFormat(locale, {month: style, year: style === 'long' ? 'numeric' : undefined, timeZone: 'UTC'})
    .format(new Date(month + '-01T12:00:00Z'));
}

function Tile({label, value, delta, unit}: {label: string; value: string; delta: number | null; unit: string}) {
  return <div className="tile"><p>{label}</p><strong>{value}</strong><span className={delta === null ? 'muted' : delta < 0 ? 'negative' : 'positive'}>{change(delta, unit)}{delta !== null && <small> vs prior month</small>}</span></div>;
}

function Trend({rows}: {rows: Dashboard['trend']}) {
  const max = Math.max(...rows.map(row => row.revenue), 1);
  return <section className="panel trend" aria-labelledby="trend-title">
    <div className="panel-head"><div><h2 id="trend-title">Revenue & contribution</h2><p>Monthly totals through the selected period</p></div>
      <div className="legend" aria-hidden="true"><span>Revenue</span><span>Contribution</span></div></div>
    <ul className="bars" aria-label="Monthly revenue and contribution">
      {rows.map(row => <li key={row.month}>
        <div className="barpair" aria-hidden="true">
          <span title={money(row.revenue)} style={{height: 100 * row.revenue / max + '%'}} />
          <span className={row.contribution < 0 ? 'loss' : ''} title={money(row.contribution)} style={{height: 100 * Math.abs(row.contribution) / max + '%'}} />
        </div><span>{monthLabel(row.month, 'short')}</span>
        <span className="sr-only">: Revenue {money(row.revenue)}, contribution {money(row.contribution)}.</span>
      </li>)}
    </ul>
  </section>;
}

function App() {
  const [selected, setSelected] = useState('');
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [sort, setSort] = useState('revenue');

  useEffect(() => {
    const controller = new AbortController();
    setError(false);
    fetch('/api/dashboard' + (selected ? '?' + new URLSearchParams({month: selected}) : ''), {signal: controller.signal})
      .then(response => { if (!response.ok) throw new Error('Dashboard unavailable'); return response.json(); })
      .then((result: Dashboard) => { if (!controller.signal.aborted) setData(result); })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [selected, retry]);

  const busy = !error && (!data || Boolean(selected && selected !== data.month));
  const previous = data?.previous;
  const marginDelta = data ? diff(data.totals.margin_pct, previous?.margin_pct ?? null) : null;
  const revenueDelta = data ? growth(data.totals.revenue, previous?.revenue) : null;
  const products = [...(data?.products ?? [])].sort((a, b) => {
    if (sort === 'change') return (a.margin_change_pp ?? Infinity) - (b.margin_change_pp ?? Infinity);
    if (sort === 'margin') return (a.margin_pct ?? Infinity) - (b.margin_pct ?? Infinity);
    return b.revenue - a.revenue;
  });
  const driver = [...products].filter(row => (row.margin_change_pp ?? 0) < 0).sort((a, b) => a.margin_change_pp! - b.margin_change_pp!)[0];

  return <>
    <header className="top"><div className="shell brand"><span className="logo" aria-hidden="true">M</span>MarginLens <span className="tag">SAMPLE DATA</span></div></header>
    <main className="shell">
      <div className="intro"><div><span className="eyebrow">RETAIL PERFORMANCE</span><h1>Margin overview</h1><p>See what you sold, what it cost, and what was left.</p></div>
        {data && <label className="control">Reporting month<select value={selected || data.month} onChange={event => setSelected(event.target.value)}>
          {[...data.months].reverse().map(month => <option key={month} value={month}>{monthLabel(month)}</option>)}
        </select></label>}
      </div>
      {busy && <p role="status">Loading {selected ? monthLabel(selected) : 'sample data'}…</p>}
      {error && <div className="error"><p role="alert">Couldn't load the dashboard. Check that the API is running.</p><button onClick={() => {setError(false); setRetry(retry + 1);}}>Retry</button></div>}
      {!busy && !error && data && <>
        <div className="tiles">
          <Tile label="Revenue" value={money(data.totals.revenue)} delta={revenueDelta} unit="%" />
          <Tile label="Contribution margin" value={money(data.totals.contribution)} delta={growth(data.totals.contribution, previous?.contribution)} unit="%" />
          <Tile label="Margin rate" value={percent(data.totals.margin_pct)} delta={marginDelta} unit=" pp" />
        </div>
        {driver && marginDelta !== null && marginDelta < 0 && <aside className="insight"><span className="dot" aria-hidden="true"/><div><strong>{revenueDelta !== null && revenueDelta > 0 ? 'Revenue rose, but the margin rate fell.' : 'Margin rate fell this month.'}</strong>
          <p>{driver.name} had the largest product margin-rate drop ({change(driver.margin_change_pp, ' pp')}) and accounted for {percent(driver.revenue_share_pct)} of revenue.</p></div></aside>}
        <Trend rows={data.trend} />
        <section className="panel" aria-labelledby="product-title">
          <div className="panel-head"><div><h2 id="product-title">Product breakdown</h2><p>Compare profitability across products</p></div>
            <label className="control">Sort by<select value={sort} onChange={event => setSort(event.target.value)}><option value="revenue">Highest revenue</option><option value="margin">Lowest margin rate</option><option value="change">Largest margin drop</option></select></label>
          </div>
          <div className="scroll" tabIndex={0} role="region" aria-label="Product breakdown table">
            <table><thead><tr><th scope="col">Product</th><th scope="col">Revenue</th><th scope="col">Variable cost</th><th scope="col">Contribution</th><th scope="col">Margin rate</th><th scope="col">Change vs prior</th></tr></thead>
              <tbody>{products.map(product => <tr key={product.name}><th scope="row">{product.name}</th><td>{money(product.revenue)}</td><td>{money(product.variable_cost)}</td><td>{money(product.contribution)}</td><td>{percent(product.margin_pct)}</td><td className={(product.margin_change_pp ?? 0) < 0 ? 'negative' : ''}>{product.margin_change_pp === null ? '—' : change(product.margin_change_pp, ' pp')}</td></tr>)}</tbody>
            </table>
          </div>
        </section>
        <footer>Illustrative data in NOK. Contribution = revenue − variable costs. Margin rate = contribution ÷ revenue.</footer>
      </>}
    </main>
  </>;
}
createRoot(document.getElementById('root')!).render(<App />);
