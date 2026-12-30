import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowUpRight, Check, Loader2, Smartphone, Tv, UsersRound } from 'lucide-react';
import { useTVContext } from '@/contexts/TVBroadcastContext';
import { PartyInviteCard } from './PartyInviteCard';
import './party-stage.css';

interface Devices {
  enable?: () => void;
  busy?: boolean;
  error?: string;
  evening?: boolean;
  invite?: { code: string; token?: string; compact: boolean };
}

export function PartyDevices({ enable, busy, error, evening, invite }: Devices) {
  const tv = useTVContext();
  const linked = !!tv?.hasViewer;
  const { t } = useTranslation();
  return <section className="eb-devices" data-testid={evening ? 'evening-tv' : 'party-devices'} data-connected={linked}>
    <div className="eb-devices-row">
      <button type="button" data-testid={evening ? 'evening-connect-tv' : 'lobby-tv-tile'}
        data-connected={linked} onClick={() => tv?.openConnection()}>
        <span className="eb-device-symbol"><Tv /></span>
        <span>{t('partyHub.tv')}<small data-testid={linked ? 'lobby-tv-status' : undefined}>
          {linked ? t('partyPlay.lobby.tvOn') : t('partyHub.optional')}</small></span>
        {linked ? <Check /> : <ArrowUpRight />}
      </button>
      {invite ?
        <div className="eb-device-on" role="status">
          <span className="eb-device-symbol"><Smartphone /></span>
          <span>{t('partyHub.phones')}<small>{linked ? t('partyHub.onTv') : t('partyHub.onDevice')}</small></span>
          <Check />
        </div> :
        <button type="button" data-testid={evening ? 'evening-joystick-mode' : 'party-switch-joystick'}
          disabled={busy || !enable} onClick={enable} aria-busy={!!busy}>
          <span className="eb-device-symbol"><Smartphone /></span>
          <span>{t('partyHub.phones')}<small>{busy ? t('smartHost.connecting') : t('partyHub.activate')}</small></span>
          {busy ? <Loader2 className="motion-safe:animate-spin"/> : <ArrowUpRight />}
        </button>}
    </div>
    {error && <p className="eb-hub-error" role="alert">{error}</p>}
    {invite && <PartyInviteCard {...invite} compact={linked || invite.compact} />}
  </section>;
}

export function PartyStage({ people, planned, ready, onBack, ...devices }: Devices & {
  people: number; planned: number; ready?: number; onBack: () => void;
}) {
  const { t } = useTranslation();
  return <div className="eb-stage" data-testid="lobby-stage">
    <header>
      <button type="button" aria-label={t('common.back')} onClick={onBack}><ArrowLeft className="rtl:rotate-180" /></button>
      <div className="eb-stage-copy">
        <small>EventBliss</small>
        <h1>{t('partyPlay.evening.title')}</h1>
        <div className="eb-stage-meta" aria-live="polite">
          <span key={people} data-testid="lobby-ready-count"><UsersRound size={16} />
            {ready !== undefined && people > 0 ? t('partyPlay.ready.count',{ready,total:people}) : t('partyControllers.players',{count:people})}</span>
          {planned>0 && <span>{t('partyPlay.lobby.planned',{count:planned})}</span>}
        </div>
      </div>
    </header>
    <PartyDevices {...devices} />
  </div>;
}
