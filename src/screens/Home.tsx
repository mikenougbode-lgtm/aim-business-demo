import { useLiveQuery } from 'dexie-react-hooks';
import { db, isLow, startOfDay, DAY, PAY_LABEL, type Pay } from '../db';
import { fcfa, num, plural } from '../util';
import { Icon } from '../icons';
import { Header } from '../ui';
import type { Tab } from '../App';

const WEEK = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'];

export default function Home({ go, openAssistant }: { go: (t: Tab) => void; openAssistant: () => void }) {
  const t0 = startOfDay();
  const data = useLiveQuery(async () => {
    const [sales, products, customers, owner, shop] = await Promise.all([
      db.sales.where('at').aboveOrEqual(t0 - 6 * DAY).toArray(),
      db.products.toArray(),
      db.customers.toArray(),
      db.settings.get('owner'),
      db.settings.get('shop')
    ]);
    return { sales, products, customers, owner: owner?.value ?? '', shop: shop?.value ?? '' };
  }, [t0]);
  if (!data) return null;

  const { sales, products, customers } = data;
  const perDay = Array.from({ length: 7 }, (_, i) => {
    const a = t0 - (6 - i) * DAY;
    return { day: WEEK[new Date(a).getDay()], total: sales.filter((s) => s.at >= a && s.at < a + DAY).reduce((x, s) => x + s.total, 0) };
  });
  const today = perDay[6].total;
  const yesterday = perDay[5].total;
  const change = yesterday ? Math.round(((today - yesterday) / yesterday) * 100) : 0;
  const todaySales = sales.filter((s) => s.at >= t0);
  const byPay = Object.entries(
    todaySales.reduce<Record<string, number>>((m, s) => ((m[s.pay] = (m[s.pay] ?? 0) + s.total), m), {})
  ).sort((a, b) => b[1] - a[1]);
  const low = products.filter(isLow);
  const debtors = customers.filter((c) => c.debt > 0);
  const owed = debtors.reduce((s, c) => s + c.debt, 0);
  const max = Math.max(...perDay.map((d) => d.total), 1);
  const hour = new Date().getHours();

  return (
    <>
      <Header>
        <div className="hd-top">
          <img src={import.meta.env.BASE_URL + 'aim-mark.png'} alt="AIM" width={30} height={30} />
          <small>{data.shop}</small>
        </div>
        <p className="hello">{hour < 18 ? 'Bonjour' : 'Bonsoir'} {data.owner}</p>
        <small>Ventes du jour</small>
        <div className="big">{fcfa(today)}</div>
        {yesterday > 0 && <span className={'pill' + (change < 0 ? ' down' : '')}>{change >= 0 ? '+' : ''}{change} % par rapport à hier</span>}
        <div className="week" aria-label="Ventes des 7 derniers jours">
          {perDay.map((d, i) => (
            <div key={i} className={i === 6 ? 'on' : ''}>
              <i style={{ height: `${Math.max(4, (d.total / max) * 100)}%` }} title={fcfa(d.total)} />
              <span>{i === 6 ? 'auj.' : d.day}</span>
            </div>
          ))}
        </div>
      </Header>

      <div className="body">
        <button className="card row-link" onClick={() => go('vendre')}>
          <div>
            <b>{plural(todaySales.length, 'vente', 'ventes')} aujourd'hui</b>
            <small>{byPay.length ? byPay.map(([p, v]) => `${PAY_LABEL[p as Pay]} ${num(v)}`).join(' · ') : 'Aucune vente pour l\'instant'}</small>
          </div>
          <span className="chev">›</span>
        </button>

        <button className="card row-link" onClick={() => go('stock')}>
          <div>
            <b className={low.length ? 'red' : ''}>{low.length ? `À commander : ${plural(low.length, 'produit', 'produits')}` : 'Stock en ordre'}</b>
            <small>{low.length ? low.slice(0, 3).map((p) => `${p.name} (${p.qty || 'rupture'})`).join(', ') : 'Aucune rupture prévue'}</small>
          </div>
          <span className="chev">›</span>
        </button>

        <button className="card row-link" onClick={() => go('clients')}>
          <div>
            <b>On vous doit {fcfa(owed)}</b>
            <small>{plural(debtors.length, 'client', 'clients')} à relancer</small>
          </div>
          <span className="chev">›</span>
        </button>

        <button className="cta" onClick={openAssistant}>
          <Icon name="mic" /> Parler à AIM
        </button>
      </div>
    </>
  );
}
