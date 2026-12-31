import { useState, useCallback, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import { Play, Wifi, Check } from "lucide-react";
import { playableGames } from '@/lib/playable-games';
import { GameStage, StageHeader, StageAction, StageFooter } from "./GameStage";
import { getGameTheme, canonicalGameId } from "./game-theme";
import { cn } from "@/lib/utils";
import { getPlayerColor, getPlayerInitial } from "./player-colors";
import { PlayerSetup, type PlayerSetupPlayer } from "./PlayerSetup";
import { useInitialRoster } from "./useInitialRoster";
import { GameRulesModal, RulesHelpButton } from "./GameRulesModal";
import { useAutoShowRules } from "./useAutoShowRules";
import { PremiumImageChoiceCard } from "./PremiumImageChoiceCard";

export interface GameMode {
  id: string;
  name: string;
  desc: string;
  icon: React.ReactNode;
}

export interface SettingsConfig {
  timer: { min: number; max: number; default: number; step: number; label: string };
  rounds: { min: number; max: number; default: number; step: number; label: string };
}

interface SetupPlayer {
  id: string;
  name: string;
}

export interface OnlinePlayer {
  id: string;
  name: string;
  color: string;
  avatar: string;
}

interface GameSetupProps {
  modes: GameMode[];
  settings: SettingsConfig;
  onStart: (
    players: { id: string; name: string; color: string; avatar: string }[],
    mode: string,
    settings: { timer: number; rounds: number }
  ) => void;
  title?: string;
  gameId?: string;
  minPlayers?: number;
  maxPlayers?: number;
  onlinePlayers?: OnlinePlayer[];
  /** Optional generated artwork turns the compact mode grid into cinematic cards. */
  modeAssets?: Record<string, string>;
  fixedTimerByMode?: Record<string, number>;
  accent?: string;
}

let nextPlayerId = 1;
function createPlayer(name?: string): SetupPlayer {
  const id = `p-${nextPlayerId++}`;
  return { id, name: name ?? "" };
}

export function GameSetup({
  modes,
  settings,
  onStart,
  title,
  gameId = "",
  minPlayers = 2,
  maxPlayers = 20,
  onlinePlayers,
  modeAssets,
  fixedTimerByMode,
  accent: accentOverride,
}: GameSetupProps) {
  const { t } = useTranslation();
  const game = playableGames.find(item => item.id === canonicalGameId(gameId));
  const accent = accentOverride ?? getGameTheme(gameId).accent;
  const { showRules, openRules, closeRules } = useAutoShowRules(gameId);

  // A connected game must never start with the two editable placeholders,
  // even when a host starts immediately or the roster is still arriving.
  const roster = useInitialRoster();
  const partyPlayers = onlinePlayers ? undefined : roster;

  // Vorbelegte Namen ueber i18n — hartkodiertes "Spieler N" erschien sonst
  // auch in einer englischen Oberflaeche.
  const nameFor = useCallback((n: number) => t("games.setup.playerN", { n }), [t]);
  const [localPlayers, setPlayers] = useState<SetupPlayer[]>(() => partyPlayers?.map(({ id, name }) => ({ id, name })) ?? [
    createPlayer(nameFor(1)),
    createPlayer(nameFor(2)),
  ]);

  const players = onlinePlayers ?? localPlayers;
  const rosterKey = JSON.stringify(partyPlayers?.map(({ id, name }) => [id, name]));
  const lastRoster = useRef(rosterKey);
  useEffect(() => {
    if (lastRoster.current === rosterKey) return;
    lastRoster.current = rosterKey;
    if (partyPlayers) setPlayers(partyPlayers.map(({ id, name }) => ({ id, name })));
  }, [partyPlayers, rosterKey]);

  const [selectedMode, setSelectedMode] = useState(modes[0]?.id ?? "");
  const [timer, setTimer] = useState(settings.timer.default);
  const [rounds, setRounds] = useState(settings.rounds.default);

  const addPlayer = useCallback(() => {
    setPlayers((prev) => {
      if (prev.length >= maxPlayers) return prev;
      return [...prev, createPlayer(nameFor(prev.length + 1))];
    });
  }, [maxPlayers, nameFor]);

  const removePlayer = useCallback(
    (id: string) => {
      setPlayers((prev) => {
        if (prev.length <= minPlayers) return prev;
        return prev.filter((p) => p.id !== id);
      });
    },
    [minPlayers]
  );

  const updateName = useCallback((id: string, name: string) => {
    setPlayers((prev) => prev.map((p) => (p.id === id ? { ...p, name } : p)));
  }, []);

  // Import participant names from one of the user's events. REPLACES the whole
  // roster with the imported names (so the "Spieler 1/2" placeholders don't
  // linger), capped at max and padded up to min.
  const handleImportNames = useCallback((names: string[]) => {
    setPlayers(() => {
      const merged = names.slice(0, maxPlayers).map((n) => createPlayer(n));
      while (merged.length < minPlayers) merged.push(createPlayer(nameFor(merged.length + 1)));
      return merged;
    });
  }, [maxPlayers, minPlayers, nameFor]);

  // Für den einheitlichen PlayerSetup-Block: echte Online-Spieler sind read-only
  // (ihr Name ist auf deren eigenem Gerät maßgeblich); lokale/Party-Spieler editierbar.
  const setupPlayers: PlayerSetupPlayer[] = players.map((p) => {
    const online = onlinePlayers?.find((op) => op.id === p.id);
    return { id: p.id, name: p.name, color: online?.color, avatar: online?.avatar, readOnly: !!online };
  });

  const artwork = modeAssets?.[selectedMode] ?? (modeAssets && Object.values(modeAssets)[0]) ?? game?.image;
  const fixedTimer = fixedTimerByMode?.[selectedMode];
  const canStart = players.length >= minPlayers && players.length <= maxPlayers && players.every((p) => p.name.trim().length > 0) && selectedMode;

  const handleStart = () => {
    if (!canStart) return;
    const mapped = players.map((p, i) => {
      // Use online player's color if available
      const onlineMatch = onlinePlayers?.find(op => op.id === p.id);
      return {
        id: p.id,
        name: p.name.trim(),
        color: onlineMatch?.color || getPlayerColor(i),
        avatar: onlineMatch?.avatar || getPlayerInitial(p.name),
      };
    });
    onStart(mapped, selectedMode, { timer: fixedTimer ?? timer, rounds });
  };

  return (
    <GameStage gameId={gameId} className="game-setup-stage">
      <div className="relative mx-auto max-w-3xl space-y-8">
        {/* Header with rules button */}
        {artwork ? (
          <section className="game-poster relative min-h-[220px] overflow-hidden rounded-[24px] border border-white/10">
            <img
              src={artwork}
              alt=""
              aria-hidden="true"
              decoding="async"
              fetchPriority="high"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#090711] via-[#090711]/45 to-black/10" />
            <div className="relative flex min-h-[210px] flex-col justify-end p-6">
              <div className="absolute end-4 top-4 rounded-full bg-black/60">
                {gameId ? <RulesHelpButton onClick={openRules} /> : null}
              </div>
              <p className="stage-eyebrow" style={{ color: accent }}>
                {t(modeAssets ? 'games.setup.selectMode' : 'games.setup.title')}
              </p>
              <h1 className="stage-title text-white">
                {title ?? t('games.setup.title')}
              </h1>
            </div>
          </section>
        ) : (
          <StageHeader eyebrow={t('games.setup.title')} title={title ?? t('games.setup.title')} trailing={gameId ? <RulesHelpButton onClick={openRules} /> : undefined} />
        )}

        {/* Player list — einheitlicher PlayerSetup-Block (oben, 1. Sektion) */}
        <PlayerSetup
          locked={!!onlinePlayers}
          players={setupPlayers}
          onAdd={addPlayer}
          onRemove={removePlayer}
          onRename={updateName}
          onImportNames={handleImportNames}
          min={minPlayers}
          max={maxPlayers}
          accent={accent}
          hint={onlinePlayers ? (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#df8eff]/10 border border-[#df8eff]/20">
              <Wifi className="w-3 h-3 text-[#df8eff]" />
              <span className="text-[10px] font-bold text-[#df8eff] uppercase tracking-wider">{t('games.setup.onlineRoom')}</span>
            </div>
          ) : undefined}
        />

        {/* Mode selection */}
        {modes.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400">{t(modeAssets ? 'games.setup.selectMode' : 'games.setup.title')}</h2>
            <div className={`grid grid-cols-2 gap-3 ${modeAssets && modes.length >= 5 ? 'sm:grid-cols-3' : ''}`}>
              {modes.map((mode) => (
                modeAssets?.[mode.id] ? (
                  <PremiumImageChoiceCard
                    key={mode.id}
                    title={mode.name}
                    subtitle={mode.desc}
                    image={modeAssets[mode.id]}
                    selected={selectedMode === mode.id}
                    onClick={() => setSelectedMode(mode.id)}
                    accent={accent}
                  />
                ) : (
                  <motion.button
                    key={mode.id}
                    onClick={() => setSelectedMode(mode.id)}
                    aria-pressed={selectedMode === mode.id}
                    className="setup-mode-choice relative flex flex-col items-start gap-2 p-4 rounded-2xl border text-left"
                    style={{ borderColor:selectedMode === mode.id ? accent : '#ffffff20', background:selectedMode === mode.id ? `${accent}12` : 'var(--stage-surface)' }}
                    whileTap={{ scale: 0.97 }}
                  >
                    {selectedMode === mode.id && <Check className="absolute right-3 top-3 h-4 w-4" style={{color:accent}} aria-hidden />}
                    <span className="text-sm font-bold pr-5 text-white">{mode.name}</span>
                    <span className="text-xs leading-relaxed text-[var(--stage-muted)]">{mode.desc}</span>
                  </motion.button>
                )
              ))}
            </div>
          </section>
        )}

        {/* Settings sliders */}
        <section className="setup-settings space-y-5 border-t border-white/10 pt-6">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400">
            {t('games.setup.settings')}
          </h2>
          {fixedTimer !== undefined ? <div className="flex items-center justify-between text-sm text-white"><span>{settings.timer.label}</span><strong>{fixedTimer} s</strong></div> : <SliderSetting
            label={settings.timer.label}
            value={timer}
            min={settings.timer.min}
            max={settings.timer.max}
            step={settings.timer.step}
            onChange={setTimer}
            suffix="s"
          />}
          <SliderSetting
            label={settings.rounds.label}
            value={rounds}
            min={settings.rounds.min}
            max={settings.rounds.max}
            step={settings.rounds.step}
            onChange={setRounds}
          />
        </section>

        {/* Start button */}
        <StageFooter className="setup-start-bar">
        <StageAction
          onClick={handleStart}
          disabled={!canStart}
          className="w-full text-base"
        >
          <Play className="w-5 h-5" />
          {t('games.setup.startGame')}
        </StageAction>
        </StageFooter>
      </div>

      {/* Rules Modal */}
      {gameId && <GameRulesModal gameId={gameId} open={showRules} onClose={closeRules} />}
    </GameStage>
  );
}

function SliderSetting({
  label,
  value,
  min,
  max,
  step,
  onChange,
  suffix = "",
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  suffix?: string;
}) {
  return (
    <div className="space-y-3">
      <div className="flex justify-between text-sm">
        <span className="text-gray-300">{label}</span>
        <span className="text-[var(--stage-accent)] text-lg font-bold tabular-nums">
          {value}
          {suffix}
        </span>
      </div>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-8 cursor-pointer accent-[var(--stage-accent)]"
      />
    </div>
  );
}
