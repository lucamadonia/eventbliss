import { useState } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  Minus,
  Plus,
  QrCode,
  Shuffle,
  Smartphone,
  Users,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useHaptics } from "@/hooks/useHaptics";
import { useHiddenGames } from "@/hooks/useHiddenGames";
import { smartPlan } from "../party/smart-plan";
import type { Chapter } from "../OnboardingSlides";

// All examples are disposable. No invitations, responses or changes to a
// running party are sent when someone tries the controls.
function GameExample({ gap }: { gap: boolean }) {
  const { t } = useTranslation();
  const hidden = useHiddenGames();
  const [offset, setOffset] = useState(0);
  const [planned, setPlanned] = useState(false);
  const plan = smartPlan({
    people: 8,
    minutes: gap ? 12 : 30,
    mood: gap ? "social" : "laugh",
    premium: false,
    hidden,
    offset,
  });
  const first = plan.games[0];
  if (!first) return <span>{t("smartHost.noMatch")}</span>;

  if (gap) {
    // The sample dinner is at 19:30. Show the real estimated end time.
    const end = 18 + Math.ceil(first.minutes);
    return (
      <button
        type="button"
        className="tour-row"
        aria-pressed={planned}
        onClick={() => setPlanned(!planned)}
      >
        <img src={first.image} width={44} height={44} alt="" />
        <span className="tour-detail">
          <small>{planned ? t("agenda.added") : t("agenda.plan")}</small>
          <strong>
            {t(first.nameKey)} · <bdi dir="ltr">19:18 – 19:{end}</bdi>
          </strong>
        </span>
        <span className="tour-action">{planned ? <Check /> : <Plus />}</span>
      </button>
    );
  }
  return (
    <button
      type="button"
      className="tour-row"
      disabled={!plan.alternatives}
      onClick={() => setOffset((n) => n + 1)}
    >
      <span className="tour-covers" aria-hidden>
        {plan.games.map((game) => (
          <img key={game.id} alt="" src={game.image} width={38} height={48} />
        ))}
      </span>
      <span className="tour-detail">
        <small>
          {t("smartHost.playing", { n: 8 })} ·{" "}
          {t("nativeExtra.partyNight.durationMin", { n: plan.duration })}
        </small>
        <strong aria-live="polite">{plan.games.map((game) => t(game.nameKey)).join(" · ")}</strong>
      </span>
      {plan.alternatives && (
        <span className="tour-action" aria-label={t("smartHost.remix")} role="img">
          <Shuffle />
        </span>
      )}
    </button>
  );
}

function SplitExample() {
  const { t, i18n } = useTranslation();
  const [people, setPeople] = useState(8);
  const format = new Intl.NumberFormat(i18n.language, {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 0,
  });
  return (
    <>
      <span className="tour-detail" aria-live="polite">
        <small>
          {format.format(96)} · {t("native.onboarding.costs.label")}
        </small>
        <strong>
          {format.format(96 / people)} {t("native.onboarding.share")}
        </strong>
      </span>
      <button
        type="button"
        disabled={people <= 2}
        aria-label={t("smartHost.fewer")}
        onClick={() => setPeople(people - 1)}
      >
        <Minus />
      </button>
      <b className="tour-people">
        <Users size={15} aria-hidden />
        {people}
      </b>
      <button
        type="button"
        disabled={people >= 12}
        aria-label={t("smartHost.more")}
        onClick={() => setPeople(people + 1)}
      >
        <Plus />
      </button>
    </>
  );
}

function Example({ chapter }: { chapter: Chapter }) {
  const { t } = useTranslation();
  const [checked, setChecked] = useState(false);
  const [vote, setVote] = useState<"sea" | "mountains">();
  switch (chapter) {
    case "plan":
      return (
        <button
          type="button"
          className="tour-row"
          aria-pressed={checked}
          onClick={() => setChecked(!checked)}
        >
          <span className="tour-tick">{checked && <Check size={18} strokeWidth={3} />}</span>
          <span className="tour-detail">
            <small>{t("native.onboarding.tasks")}</small>
            <strong>{t("native.onboarding.task")}</strong>
          </span>
          <b className="tour-ring" aria-live="polite">
            {checked ? 4 : 3}/4
          </b>
        </button>
      );
    case "invite":
      return (["sea", "mountains"] as const).map((option) => (
        <button
          type="button"
          className="tour-choice"
          key={option}
          aria-pressed={vote === option}
          onClick={() => setVote(option)}
        >
          {t(`evening.${option}`)}
          {vote && <b dir="ltr">{(option === "sea" ? 4 : 2) + Number(option === vote)}/7</b>}
        </button>
      ));
    case "location":
      return (
        <Link replace className="tour-row" to="/marketplace">
          <strong className="tour-detail">{t("native.onboarding.browse")}</strong>
          <ArrowUpRight />
        </Link>
      );
    case "schedule":
    case "games":
      return <GameExample gap={chapter === "schedule"} />;
    case "costs":
      return <SplitExample />;
    case "tv":
      return (
        <button
          type="button"
          className="tour-row"
          role="switch"
          aria-checked={checked}
          onClick={() => setChecked(!checked)}
        >
          {checked ? <QrCode /> : <Smartphone />}
          <span className="tour-detail">
            <small>{t("smartHost.playing", { n: 8 })}</small>
            <strong>{t(checked ? "native.onboarding.phones" : "native.onboarding.shared")}</strong>
          </span>
          <span className="tour-toggle" />
        </button>
      );
    case "finale":
      return (
        <button
          type="button"
          className="tour-row"
          aria-pressed={checked}
          onClick={() => setChecked(!checked)}
        >
          <span className="tour-detail">
            <small>{t("native.onboarding.names")}</small>
            <strong>1. {checked ? "Mila" : t("smartHost.player", { n: 1 })} · 420</strong>
          </span>
          <span className="tour-action">{checked ? <Eye /> : <EyeOff />}</span>
        </button>
      );
  }
}

export function TourExample({ chapter }: { chapter: Chapter }) {
  const { t } = useTranslation();
  const haptics = useHaptics();
  return (
    <>
      <div
        className="tour-demo"
        data-testid={`demo-${chapter}`}
        role="group"
        aria-label={t("native.onboarding.demo")}
        onClickCapture={(e) => {
          if ((e.target as Element).closest("button, a")) haptics.light();
        }}
      >
        <Example chapter={chapter} />
      </div>
      {chapter === "finale" && (
        <Link replace to="/party?smart=1" className="tour-play">
          {t("smartHost.prepare")} <ChevronRight size={18} aria-hidden />
        </Link>
      )}
    </>
  );
}
