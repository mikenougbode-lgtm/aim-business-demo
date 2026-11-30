import { useEffect, useState } from 'react';
import { seed } from './db';
import { Icon } from './icons';
import Home from './screens/Home';
import Sell from './screens/Sell';
import Stock from './screens/Stock';
import Customers from './screens/Customers';
import More from './screens/More';
import Assistant from './screens/Assistant';

export type Tab = 'accueil' | 'vendre' | 'stock' | 'clients' | 'plus';
const TABS: [Tab, string, string][] = [
  ['accueil', 'Accueil', 'home'],
  ['vendre', 'Vendre', 'vendre'],
  ['stock', 'Stock', 'stock'],
  ['clients', 'Clients', 'clients'],
  ['plus', 'Plus', 'plus']
];
const fromHash = (): Tab => {
  const h = location.hash.slice(1) as Tab;
  return TABS.some((t) => t[0] === h) ? h : 'accueil';
};

export default function App() {
  const [tab, setTab] = useState<Tab>(fromHash);
  const [ready, setReady] = useState(false);
  const [assistant, setAssistant] = useState(false);

  useEffect(() => { seed().then(() => setReady(true)); }, []);
  useEffect(() => {
    const h = () => setTab(fromHash());
    addEventListener('hashchange', h);
    return () => removeEventListener('hashchange', h);
  }, []);
  const go = (t: Tab) => { location.hash = t; setTab(t); window.scrollTo(0, 0); };

  if (!ready) return <div className="splash"><img src={import.meta.env.BASE_URL + 'aim-mark.png'} alt="AIM Business" width={96} height={96} /></div>;

  return (
    <div className="app">
      <main>
        {tab === 'accueil' && <Home go={go} openAssistant={() => setAssistant(true)} />}
        {tab === 'vendre' && <Sell />}
        {tab === 'stock' && <Stock />}
        {tab === 'clients' && <Customers />}
        {tab === 'plus' && <More />}
      </main>
      {tab !== 'accueil' && (
        <button className="fab" onClick={() => setAssistant(true)} aria-label="Parler à l'assistant AIM">
          <Icon name="mic" size={24} />
        </button>
      )}
      <nav className="tabbar">
        {TABS.map(([id, label, icon]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => go(id)} aria-current={tab === id ? 'page' : undefined}>
            <Icon name={icon} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
      {assistant && <Assistant onClose={() => setAssistant(false)} />}
    </div>
  );
}
