import { useState } from "react";
import {
  ArrowRight,
  Brain,
  Clock3,
  Dices,
  Heart,
  Laugh,
  Minus,
  Plus,
  Shuffle,
  Sparkles,
  Swords,
  UsersRound,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useHaptics } from "@/hooks/useHaptics";
import { usePartyAccess } from "@/hooks/usePartyAccess";
import { useHiddenGames } from "@/hooks/useHiddenGames";
import type { ControllerPartyData } from "@/games/party/controller-api";
import { MAX_PARTY_PLAYERS } from "@/games/party/session-schema";
import { PartySheet } from "./PartySheet";
import { partyMoods, smartPlan, type PartyMood } from "./smart-plan";
import "./smart-party.css";

const icons = {
  laugh: Laugh,
  quiz: Brain,
  social: Heart,
  compete: Swords,
  family: UsersRound,
  surprise: Dices,
};

export function SmartPartyButton({
  open,
  disabled,
}: {
  open: () => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const haptics = useHaptics();
  return (
    <button
      type="button"
      className="smart-launch"
      data-testid="smart-open"
      disabled={disabled}
      onClick={() => {
        haptics.light();
        open();
      }}
    >
      <Sparkles aria-hidden size={22} />
      <span>
        <strong>{t("smartHost.prepare")}</strong>
        <small>{t("smartHost.prepareHint")}</small>
      </span>
      <ArrowRight aria-hidden size={20} />
    </button>
  );
}

interface Props {
  initialMinutes?: number;
  initialSize?: number;
  roster?: number;
  room?: ControllerPartyData;
  busy?: boolean;
  onClose: () => void;
  onApply: (games: string[], names: string[]) => void;
}
export function SmartPartyPlanner({
  roster = 0,
  room,
  busy,
  onClose,
  onApply,
  initialMinutes,
  initialSize,
}: Props) {
  const { t } = useTranslation();
  const haptics = useHaptics();
  const { isPremium, loading } = usePartyAccess();
  const hidden = useHiddenGames();
  const [size, setSize] = useState(
    roster ||
      (initialSize && Number.isInteger(initialSize) && initialSize >= 2
        ? Math.min(16, initialSize)
        : 8)
  );
  const [mood, setMood] = useState<PartyMood>("surprise");
  const [minutes, setMinutes] = useState(
    initialMinutes &&
      Number.isInteger(initialMinutes) &&
      initialMinutes > 0 &&
      initialMinutes <= 180
      ? initialMinutes
      : 30
  );
  const [offset, setOffset] = useState(0);
  const people = Math.max(roster, size);
  const plan = smartPlan({
    people,
    mood,
    minutes,
    offset,
    premium: isPremium,
    hidden,
    room,
  });
  const max = roster ? MAX_PARTY_PLAYERS : 16;
  const min = Math.max(2, roster);
  const waiting = busy || (!room && loading);
  function change(action: () => void) {
    haptics.light();
    setOffset(0);
    action();
  }
  function apply() {
    if (!plan.games.length || waiting) return;
    const names = room
      ? []
      : Array.from({ length: plan.seats - roster }, (_, i) =>
          t(plan.teams ? "smartHost.team" : "smartHost.player", {
            n: roster + i + 1,
          })
        );
    onApply(
      plan.games.map((game) => game.id),
      names
    );
  }

  return (
    <PartySheet
      open
      title={t("smartHost.prepare")}
      testId="smart-planner"
      onClose={onClose}
      footer={
        <button
          type="button"
          disabled={!plan.games.length || waiting}
          className="smart-apply"
          data-testid="smart-apply"
          onClick={apply}
        >
          {waiting
            ? t("smartHost.checking")
            : !plan.games.length
            ? t("smartHost.noMatch")
            : t("smartHost.apply", {
                n: plan.games.length,
                minutes: plan.duration,
              })}
          <ArrowRight size={20} aria-hidden />
        </button>
      }
    >
      <div className="smart-plan">
        <fieldset>
          <legend>{t("smartHost.howMany")}</legend>
          <div className="smart-size">
            <output data-testid="smart-count" aria-live="polite">
              <UsersRound size={18} aria-hidden />
              {plan.count}
              {plan.count === 16 && !room ? "+" : ""}
            </output>
            {room ? (
              <small>{t("smartHost.liveCount")}</small>
            ) : (
              <>
                <button
                  type="button"
                  aria-label={t("smartHost.fewer")}
                  disabled={people <= min}
                  data-testid="smart-fewer"
                  onClick={() => change(() => setSize(people - 1))}
                >
                  <Minus size={18} />
                </button>
                <button
                  type="button"
                  aria-label={t("smartHost.more")}
                  disabled={people >= max}
                  data-testid="smart-more"
                  onClick={() => change(() => setSize(people + 1))}
                >
                  <Plus size={18} />
                </button>
                {[4, 8, 12, 16]
                  .filter((n) => n >= min && n <= max)
                  .map((n) => (
                    <button
                      type="button"
                      key={n}
                      className={n === 4 || n === 12 ? "smart-wide" : undefined}
                      aria-pressed={people === n}
                      data-testid={"smart-size-" + n}
                      onClick={() => change(() => setSize(n))}
                    >
                      {n === 16 ? "16+" : n}
                    </button>
                  ))}
              </>
            )}
          </div>
          {plan.teams && (
            <p data-testid="smart-teams">
              {t("smartHost.teams", { n: plan.seats })}
            </p>
          )}
        </fieldset>
        <fieldset>
          <legend>{t("smartHost.howFeel")}</legend>
          <div className="smart-moods">
            {partyMoods.map((key) => {
              const Icon = icons[key];
              return (
                <button
                  type="button"
                  key={key}
                  aria-pressed={mood === key}
                  data-testid={"smart-mood-" + key}
                  onClick={() =>
                    change(() => {
                      setMood(key);
                      if (key === "surprise") setOffset(offset + 1);
                    })
                  }
                >
                  <Icon size={18} aria-hidden />
                  {t(`smartHost.${key}`)}
                </button>
              );
            })}
          </div>
        </fieldset>
        <fieldset>
          <legend>{t("smartHost.howLong")}</legend>
          <div className="smart-time">
            {[15, 30, 60, 90].map((n) => (
              <button
                type="button"
                key={n}
                data-testid={"smart-min-" + n}
                aria-pressed={minutes === n}
                onClick={() => change(() => setMinutes(n))}
              >
                {n}
              </button>
            ))}
            <label>
              <Clock3 size={16} aria-hidden />
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={180}
                aria-label={t("smartHost.minutes")}
                value={minutes || ""}
                data-testid="smart-budget"
                onChange={(event) =>
                  change(() =>
                    setMinutes(
                      Math.max(
                        0,
                        Math.min(180, Math.floor(Number(event.target.value)))
                      )
                    )
                  )
                }
              />{" "}
              min
            </label>
          </div>
        </fieldset>
        <section>
          <div className="smart-result">
            <h3>{t("smartHost.yourPlan")}</h3>
            <button
              type="button"
              data-testid="smart-shuffle"
              disabled={!plan.alternatives}
              onClick={() => {
                haptics.light();
                setOffset(offset + 1);
              }}
            >
              <Shuffle size={16} aria-hidden />
              {t("smartHost.remix")}
            </button>
          </div>
          {!plan.games.length ? (
            <p>
              {t(plan.count < 2 ? "smartHost.waiting" : "smartHost.tryAgain")}
            </p>
          ) : (
            <ol data-testid="smart-preview">
              {plan.games.map((game) => (
                <li key={game.id} data-game={game.id}>
                  <img src={game.image} alt="" />
                  <strong>{t(game.nameKey)}</strong>
                  <small>≈ {Math.ceil(game.minutes)} min</small>
                </li>
              ))}
            </ol>
          )}
          {plan.games.length > 0 && (
            <p>
              {t(
                plan.games.length === plan.limit && minutes > plan.duration
                  ? "smartHost.limit"
                  : room
                  ? "smartHost.liveHint"
                  : "smartHost.nextStep"
              )}
            </p>
          )}
        </section>
      </div>
    </PartySheet>
  );
}
