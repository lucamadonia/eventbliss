/**
 * GameTitleBar — persistent, unified game title with filigree "?" help button.
 * Rendered by GamesHub for ALL games at the same position.
 */
import { motion } from 'framer-motion';
import { Flag, HelpCircle } from 'lucide-react';
import { useTranslation } from "react-i18next";

const GAME_ICONS: Record<string, string> = {
  bomb: '💣', taboo: '🚫', headup: '🧠', category: '⏱️',
  hochstapler: '🎭', 'drueck-das-wort': '🔤', 'wo-ist-was': '🗺️',
  'split-quiz': '🧩', 'geteilt-gequizzt': '🔗', schnellzeichner: '🎨',
  'wahrheit-pflicht': '❤️', 'this-or-that': '↔️', 'wer-bin-ich': '❓',
  'emoji-raten': '😀', 'fake-or-fact': '🎲', 'story-builder': '📖',
  flaschendrehen: '🍾', ohrwurm: '🎵', hitbuzzer: '🔔', pixeljagd: '🔍',
  closeenough: '🎯', pantomime: '🎭', brew: '🧪',
};

interface GameTitleBarProps {
  gameId: string;
  name: string;
  onHelpClick: () => void;
  /**
   * Meldung öffnen. Optional, damit bestehende Aufrufe gültig bleiben — der
   * Knopf erscheint nur, wenn ein Rückruf da ist.
   */
  onReportClick?: () => void;
}

export function GameTitleBar({ gameId, name, onHelpClick, onReportClick }: GameTitleBarProps) {
  const { t } = useTranslation();
  const icon = GAME_ICONS[gameId] || '🎮';

  return (
    <motion.div
      className="pointer-events-none fixed inset-x-0 z-[60] flex justify-center px-16"
      style={{ top: 'max(16px, env(safe-area-inset-top, 0px))' }}
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 300, damping: 25, delay: 0.2 }}
    >
      <div className="pointer-events-auto flex min-w-0 items-center gap-1 pl-3 pr-1 rounded-full bg-black/65 backdrop-blur-xl border border-white/15">
        <span aria-hidden className="text-sm max-[359px]:hidden">{icon}</span>
        <span className="truncate text-sm font-semibold text-white font-game tracking-tight" title={name}>
          {name}
        </span>
        <motion.button
          whileTap={{ scale: 0.8 }}
          onClick={(e) => { e.stopPropagation(); onHelpClick(); }}
          className="w-9 h-9 shrink-0 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors"
          title={t('gameRules.howToPlay')}
          aria-label={t('gameRules.howToPlay')}
        >
          <HelpCircle className="w-4 h-4 text-white/90" />
        </motion.button>
        {/*
          Melden. Bewusst so zurückhaltend wie der Hilfe-Knopf: Er soll da sein,
          wenn etwas nicht stimmt, und sonst nicht auffallen. Weil er hier in der
          Leiste sitzt, wirkt er in allen rund zwanzig Spielen, ohne dass eine
          einzige Spieldatei angefasst werden muss.
        */}
        {onReportClick && (
          <motion.button
            whileTap={{ scale: 0.8 }}
            onClick={(e) => { e.stopPropagation(); onReportClick(); }}
            className="w-9 h-9 shrink-0 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors"
            title={t('games.report.title')}
            aria-label={t('games.report.title')}
          >
            <Flag className="w-4 h-4 text-white/80" />
          </motion.button>
        )}
      </div>
    </motion.div>
  );
}
