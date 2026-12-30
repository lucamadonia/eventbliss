import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

/** Keep the guess clock stopped and offer a way out if map tiles never arrive. */
export function MapLoading({ retry, exit }: { retry: () => void; exit: () => void }) {
  const { t } = useTranslation();
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setUnavailable(true), 10000);
    return () => window.clearTimeout(id);
  }, []);

  return <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-[#14281f] p-6 text-center text-white">
    <p role="status">{t(unavailable ? 'games.findit.mapLoadError' : 'common.loading')}</p>
    {unavailable && <button type="button" className="min-h-12 rounded-xl bg-[#df8eff] px-6 font-bold text-[#4f006d]"
      data-testid="retry-guess-map" onClick={retry}>{t('partyControllers.retry')}</button>}
    <button type="button" className="min-h-12 rounded-xl bg-white/15 px-6" onClick={exit}>{t('games.findit.mapExitBtn')}</button>
  </div>;
}
