import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CalendarHeart,
  Check,
  Clock3,
  Gamepad2,
  Mail,
  MapPin,
  Palette,
  Receipt,
  Trophy,
  Tv,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import brandMark from "@/assets/eventbliss-splash-mark-v2.png";
import { useAppSwitches } from "@/hooks/useAppSwitches";
import { useHaptics } from "@/hooks/useHaptics";
import { useBackGuard } from "@/lib/back-guard";
import { TourExample } from "./onboarding/TourExample";
import { DesignPicker } from "@/components/DesignPicker";
import { currentDesign } from "@/lib/app-designs";
import { useTheme } from "next-themes";
import "./onboarding/tour.css";

const chapters = [
  { id: "plan", icon: CalendarHeart, color: "#d3b1ff" },
  { id: "invite", icon: Mail, color: "#ffabc9" },
  { id: "location", icon: MapPin, color: "#79eddf" },
  { id: "schedule", icon: Clock3, color: "#81e6ff" },
  { id: "costs", icon: Receipt, color: "#ffbe83" },
  { id: "games", icon: Gamepad2, color: "#deb0ff" },
  { id: "tv", icon: Tv, color: "#8bcfff" },
  { id: "finale", icon: Trophy, color: "#ffda85" },
] as const;
export type Chapter = (typeof chapters)[number]["id"];
const withoutMarketplace = chapters.filter((c) => c.id !== "location");

export default function OnboardingSlides() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { marketplaceOff } = useAppSwitches();
  const slides = marketplaceOff ? withoutMarketplace : chapters;
  const [chapter, setChapter] = useState<Chapter>("plan");
  const [designOpen, setDesignOpen] = useState(false);
  const { theme } = useTheme();
  const design = currentDesign(theme);
  // A late feature flag may remove a slide before (or at) the current one.
  const current = chapter === "location" && marketplaceOff ? "schedule" : chapter;
  const index = slides.findIndex((s) => s.id === current);
  const last = index === slides.length - 1;
  const rtl = i18n.dir() === "rtl";
  const reduced = useReducedMotion();
  const haptics = useHaptics();
  const [ref, api] = useEmblaCarousel({
    direction: rtl ? "rtl" : "ltr",
    align: "start",
    watchSlides: false,
    duration: reduced ? 0 : 24,
    watchFocus: false,
  });
  const track = useRef<HTMLDivElement>(null);

  const previousSlides = useRef(slides);
  useLayoutEffect(() => {
    if (!api || previousSlides.current === slides) return;
    previousSlides.current = slides;
    api.reInit({ startIndex: index });
    setChapter(current);
  }, [api, slides, current, index]);

  useEffect(() => {
    if (!api) return;
    const onSelect = () => {
      const next = slides[api.selectedScrollSnap()];
      if (next) setChapter(next.id);
    };
    api.on("select", onSelect);
    return () => {
      api.off("select", onSelect);
    };
  }, [api, slides]);

  useLayoutEffect(() => {
    const active = track.current?.children[index];
    if (active) active.scrollTop = 0;
  }, [index]);

  const leave = (path = "/") => {
    haptics.light();
    navigate(path, { replace: true });
  };
  const jump = (to: number) => {
    if (to < 0 || to >= slides.length) return;
    haptics.select();
    api?.scrollTo(to, !!reduced || Math.abs(index - to) > 1);
  };
  const back = () => {
    if (index) jump(index - 1);
    else leave();
  };
  useBackGuard(
    () => {
      back();
      return true;
    },
    true,
    "route"
  );

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (designOpen || e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      if (e.key === "Escape") leave();
      if (e.key === "ArrowRight") jump(index + (rtl ? -1 : 1));
      if (e.key === "ArrowLeft") jump(index + (rtl ? 1 : -1));
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  return (
    <section
      className="eb-tour"
      data-testid="app-tour"
      data-chapter={current}
      aria-label={t("smartHost.tour")}
      style={{ "--tone": slides[index].color } as CSSProperties}
    >
      <header className="tour-top">
        <div className="tour-bar">
          <img alt="" src={brandMark} width={30} height={30} /> EventBliss
          <span>{t("native.onboarding.demo")}</span>
          <button type="button" onClick={() => leave()} data-testid="tour-skip">
            {t(last ? "common.close" : "native.onboarding.skip")} <X size={15} aria-hidden />
          </button>
        </div>
        <div className="tour-steps">
          {slides.map(({ id }, i) => (
            <button
              type="button"
              key={id}
              onClick={() => jump(i)}
              data-step={id}
              aria-label={`${i + 1} · ${t(`native.onboarding.${id}.label`)}`}
              aria-current={index === i ? "step" : undefined}
              data-seen={i <= index}
            />
          ))}
        </div>
      </header>

      <div className="tour-window" ref={ref}>
        <div className="tour-track" ref={track}>
          {slides.map(({ id, icon: Icon, color }, i) => {
            const active = index === i;
            const key = "native.onboarding." + id;
            return (
              <article
                className="tour-page"
                key={id}
                aria-hidden={!active}
                ref={(el) => {
                  if (el) el.inert = !active;
                }}
                style={{ "--tone": color } as CSSProperties}
              >
                <div className="tour-layout">
                  <div className="tour-art" aria-hidden>
                    {Math.abs(index - i) <= 1 && (
                      <img
                        src={`/images/onboarding/tour/${id}.webp`}
                        width="1024"
                        height="1024"
                        alt=""
                        draggable={false}
                      />
                    )}
                  </div>
                  <div className="tour-story">
                    <div className="tour-label">
                      <Icon size={16} aria-hidden />
                      {t(key + ".label")}
                      <bdi dir="ltr">
                        {String(i + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}
                      </bdi>
                    </div>
                    <h1>{t(key + ".title")}</h1>
                    <p>{t(key + ".body")}</p>
                    <TourExample chapter={id} />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      <footer className="tour-controls">
        <span className="sr-only" aria-live="polite" aria-atomic="true">
          {index + 1} / {slides.length} {t(`native.onboarding.${current}.title`)}
        </span>
        {index === 0 && (
          <button type="button" className="tour-design" data-testid="tour-design" aria-haspopup="dialog"
            aria-expanded={designOpen} onClick={() => setDesignOpen(true)}>
            <Palette aria-hidden size={20} />
            <span>{t("appDesign.choose")}
              <small>{t(design.label)}</small>
            </span>
          </button>
        )}
        {index > 0 && (
          <button type="button" aria-label={t("common.back")} onClick={back} data-testid="tour-back">
            <ArrowLeft aria-hidden />
          </button>
        )}
        <button
          type="button"
          className="tour-next"
          data-testid="tour-next"
          onClick={() => (last ? leave("/create") : jump(index + 1))}
        >
          {t(last ? "nativeFab.createEvent" : "native.onboarding.next")}{" "}
          <ArrowRight size={21} aria-hidden />
        </button>
      </footer>
      <DesignPicker open={designOpen} onOpenChange={setDesignOpen} />
    </section>
  );
}
