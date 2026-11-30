import { useEffect, useRef, useState } from 'react';
import { ask, EXAMPLES, type Answer } from '../assistant';
import { Icon } from '../icons';
import { Sheet } from '../ui';

interface Msg { from: 'me' | 'aim'; text: string; answer?: Answer }

// Reconnaissance vocale du navigateur (Chrome Android la propose en français).
type Rec = { lang: string; interimResults: boolean; start: () => void; stop: () => void; onresult: ((e: { results: { 0: { transcript: string } }[] }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };
const SR = (window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }).SpeechRecognition
  ?? (window as unknown as { webkitSpeechRecognition?: new () => Rec }).webkitSpeechRecognition;

export default function Assistant({ onClose }: { onClose: () => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([
    { from: 'aim', text: 'Bonjour ! Dites-moi ce que vous voulez faire : vendre, vérifier le stock, savoir qui vous doit…' }
  ]);
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const rec = useRef<Rec | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs]);

  const send = async (t: string) => {
    if (!t.trim()) return;
    setText('');
    setMsgs((m) => [...m, { from: 'me', text: t }]);
    const a = await ask(t);
    setMsgs((m) => [...m, { from: 'aim', text: a.reply, answer: a }]);
  };

  const run = async (i: number) => {
    const a = msgs[i].answer;
    if (!a?.confirm) return;
    const done = await a.confirm.run();
    setMsgs((m) => m.map((x, k) => (k === i ? { ...x, answer: undefined } : x)).concat({ from: 'aim', text: done }));
  };

  const listen = () => {
    if (!SR) {
      setMsgs((m) => [...m, { from: 'aim', text: 'La dictée vocale n\'est pas disponible sur ce navigateur. Utilisez Chrome sur Android, ou écrivez votre demande.' }]);
      return;
    }
    if (listening) { rec.current?.stop(); return; }
    const r = new SR();
    r.lang = 'fr-FR';
    r.interimResults = false;
    r.onresult = (e) => send(e.results[0][0].transcript);
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    rec.current = r;
    setListening(true);
    r.start();
  };

  return (
    <Sheet title="Assistant AIM" onClose={onClose}>
      <div className="chat">
        {msgs.map((m, i) => (
          <div key={i} className={'bubble ' + m.from}>
            {m.text}
            {m.answer?.confirm && (
              <button className="tip-btn" onClick={() => run(i)}>{m.answer.confirm.label}</button>
            )}
          </div>
        ))}
        <div ref={end} />
      </div>
      {msgs.length < 3 && (
        <div className="examples">
          {EXAMPLES.map((e) => <button key={e} onClick={() => send(e)}>{e}</button>)}
        </div>
      )}
      <form className="composer" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Écrivez ou parlez…" aria-label="Votre demande" />
        <button type="button" className={'mic' + (listening ? ' live' : '')} onClick={listen} aria-label={listening ? 'Arrêter l\'écoute' : 'Parler'}>
          <Icon name="mic" />
        </button>
        <button type="submit" className="mic" aria-label="Envoyer"><Icon name="send" /></button>
      </form>
    </Sheet>
  );
}
