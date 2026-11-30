import { useEffect, useState } from 'react';
import { db, getSetting, setSetting, seed } from '../db';
import { Header, Field, Toast } from '../ui';
import { Icon } from '../icons';

const SOON = [
  ['RH et paie', 'Contrats, présences, bulletins et déclarations CNPS'],
  ['Comptabilité', 'Écritures SYSCOHADA automatiques, TVA, bilans'],
  ['Financement', 'Dossier prêt pour la banque ou la microfinance'],
  ['Boutique en ligne', 'Votre catalogue partagé en un lien']
];

export default function More() {
  const [owner, setOwner] = useState('');
  const [shop, setShop] = useState('');
  const [phone, setPhone] = useState('');
  const [toast, setToast] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    Promise.all([getSetting('owner'), getSetting('shop'), getSetting('phone')]).then(([o, s, p]) => { setOwner(o); setShop(s); setPhone(p); });
  }, []);
  const flash = (t: string) => { setToast(t); setTimeout(() => setToast(''), 2500); };

  const save = async () => {
    await Promise.all([setSetting('owner', owner.trim()), setSetting('shop', shop.trim()), setSetting('phone', phone.trim())]);
    flash('Informations enregistrées');
  };

  const backup = async () => {
    const data = {
      app: 'AIM Business', version: 1, date: new Date().toISOString(),
      products: await db.products.toArray(), customers: await db.customers.toArray(),
      sales: await db.sales.toArray(), settings: await db.settings.toArray()
    };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
    a.download = `aim-business-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    flash('Sauvegarde téléchargée');
  };

  return (
    <>
      <Header>
        <h1>Plus</h1>
        <small>Votre boutique, vos sauvegardes, les modules à venir</small>
      </Header>
      <div className="body">
        <section className="card form">
          <h3>Ma boutique</h3>
          <Field label="Prénom"><input value={owner} onChange={(e) => setOwner(e.target.value)} /></Field>
          <Field label="Nom de la boutique"><input value={shop} onChange={(e) => setShop(e.target.value)} /></Field>
          <Field label="Téléphone"><input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
          <button className="cta" onClick={save}><Icon name="check" /> Enregistrer</button>
        </section>

        <section className="card form">
          <h3>Mes données</h3>
          <p className="muted">Vos données restent sur ce téléphone et l'application fonctionne sans internet. Faites une sauvegarde régulièrement.</p>
          <button className="ghost" onClick={backup}>Télécharger une sauvegarde</button>
          {!confirmReset ? (
            <button className="ghost danger" onClick={() => setConfirmReset(true)}>Remettre les données d'exemple</button>
          ) : (
            <div className="confirm">
              <p>Toutes vos données seront remplacées par la boutique d'exemple. Continuer ?</p>
              <div className="two">
                <button className="ghost" onClick={() => setConfirmReset(false)}>Annuler</button>
                <button className="ghost danger" onClick={async () => { await seed(true); setConfirmReset(false); location.hash = 'accueil'; location.reload(); }}>Oui, remplacer</button>
              </div>
            </div>
          )}
        </section>

        <section className="card form">
          <h3>Bientôt dans AIM Business</h3>
          {SOON.map(([t, d]) => (
            <div key={t} className="soon"><b>{t}</b><small>{d}</small></div>
          ))}
        </section>

        <div className="card brand">
          <img src={import.meta.env.BASE_URL + 'aim-logo.png'} alt="AIM, Arnold International Mobility" />
          <small>AIM Business 0.1 · une solution Arnold International Mobility, Côte d'Ivoire</small>
        </div>
      </div>
      <Toast text={toast} />
    </>
  );
}
