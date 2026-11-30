import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, receivePayment, type Customer } from '../db';
import { fcfa, waLink, days, plural } from '../util';
import { Icon } from '../icons';
import { Header, Sheet, Field } from '../ui';

const initials = (n: string) => n.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();

export default function Customers() {
  const customers = useLiveQuery(() => db.customers.toArray(), []);
  const shop = useLiveQuery(() => db.settings.get('shop'), []);
  const [sel, setSel] = useState<Customer | 'new' | null>(null);
  if (!customers) return null;

  const list = customers.slice().sort((a, b) => b.debt - a.debt || a.name.localeCompare(b.name));
  const debtors = list.filter((c) => c.debt > 0);
  const owed = debtors.reduce((s, c) => s + c.debt, 0);
  const oldest = debtors.slice().sort((a, b) => (a.since ?? 0) - (b.since ?? 0))[0];
  const reminder = (c: Customer) =>
    `Bonjour ${c.name.split(' ')[0]}, j'espère que vous allez bien. Petit rappel amical de ${shop?.value ?? 'la boutique'} : il reste ${fcfa(c.debt)} à régler. Vous pouvez payer par Wave, Orange Money, MTN ou Moov. Merci beaucoup !`;

  return (
    <>
      <Header>
        <small>On vous doit</small>
        <div className="big">{fcfa(owed)}</div>
        <small>{plural(debtors.length, 'client', 'clients')} à relancer · {plural(customers.length, 'client', 'clients')} au total</small>
      </Header>
      <div className="body">
        {oldest && (
          <div className="tip">
            <b>Conseil AIM</b>
            <p>{oldest.name} vous doit {fcfa(oldest.debt)} depuis {plural(days(oldest.since), 'jour', 'jours')}. Envoyer un rappel poli sur WhatsApp ?</p>
            <a className="tip-btn" href={waLink(oldest.phone, reminder(oldest))} target="_blank" rel="noreferrer">Oui, envoyer le rappel</a>
          </div>
        )}
        {list.map((c) => (
          <div key={c.id} className="card client">
            <button className="client-main" onClick={() => setSel(c)}>
              <span className="av">{initials(c.name)}</span>
              <span className="m">
                <b>{c.name}</b>
                <small>{c.debt ? `Doit ${fcfa(c.debt)} · depuis ${plural(days(c.since), 'jour', 'jours')}` : 'À jour'}</small>
              </span>
            </button>
            {c.debt > 0 && (
              <a className="wa-link" href={waLink(c.phone, reminder(c))} target="_blank" rel="noreferrer">Relancer</a>
            )}
          </div>
        ))}
        <button className="cta" onClick={() => setSel('new')}><Icon name="add" /> Ajouter un client</button>
      </div>
      {sel && <CustomerSheet customer={sel === 'new' ? null : sel} onClose={() => setSel(null)} />}
    </>
  );
}

function CustomerSheet({ customer, onClose }: { customer: Customer | null; onClose: () => void }) {
  const [name, setName] = useState(customer?.name ?? '');
  const [phone, setPhone] = useState(customer?.phone ?? '');
  const [paid, setPaid] = useState('');

  const save = async () => {
    if (!name.trim()) return;
    if (customer) {
      await db.customers.update(customer.id!, { name: name.trim(), phone });
      if (Number(paid) > 0) await receivePayment(customer.id!, Number(paid));
    } else {
      await db.customers.add({ name: name.trim(), phone, debt: 0 });
    }
    onClose();
  };

  return (
    <Sheet title={customer ? customer.name : 'Nouveau client'} onClose={onClose}>
      {customer && customer.debt > 0 && (
        <>
          <p className="muted">Doit <b>{fcfa(customer.debt)}</b> depuis {plural(days(customer.since), 'jour', 'jours')}.</p>
          <Field label="Montant remboursé aujourd'hui (FCFA)">
            <input inputMode="numeric" value={paid} onChange={(e) => setPaid(e.target.value.replace(/\D/g, ''))} placeholder="0" />
          </Field>
          <div className="chips">
            <button onClick={() => setPaid(String(customer.debt))}>Tout ({fcfa(customer.debt)})</button>
            <button onClick={() => setPaid(String(Math.round(customer.debt / 2)))}>La moitié</button>
          </div>
        </>
      )}
      <Field label="Nom"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Konan Yao" /></Field>
      <Field label="Téléphone WhatsApp"><input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="07 00 00 00 00" /></Field>
      <button className="cta" disabled={!name.trim()} onClick={save}><Icon name="check" /> Enregistrer</button>
    </Sheet>
  );
}
