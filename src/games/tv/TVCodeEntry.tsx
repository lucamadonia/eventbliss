import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Tv } from 'lucide-react';
import brandMark from '@/assets/eventbliss-splash-mark-v2.png';
import './tv-broadcast.css';

/** Simple code entry page at /tv */
export function TVCodeEntry() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const code = (form.get('code') as string || '').toUpperCase().trim();
    if (code.length === 6) navigate(`/tv/${code}`);
  };

  return (
    <main className="tv-pair tv-greenroom tv-cut font-game">
      <div className="tv-house-lights" aria-hidden><i /><i /><i /><i /></div>
      <form onSubmit={handleSubmit}>
        <div><img src={brandMark} alt="" />EventBliss <Tv aria-hidden /></div>
        <h1><label htmlFor="tv-room-code">{t('tv.enterCode')}</label></h1>
        <input id="tv-room-code" name="code" type="text" maxLength={6} minLength={6} required
          autoComplete="off" autoCapitalize="characters" spellCheck={false} autoFocus dir="ltr"
          placeholder="· · · · · ·" onChange={event => {
            event.target.value = event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
          }} />
        <button type="submit">{t('tv.connect')} <ArrowRight aria-hidden /></button>
      </form>
    </main>
  );
}
