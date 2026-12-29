import { SmartHome } from "../SmartHome";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAppSwitches } from "@/hooks/useAppSwitches";
import { Store, LogIn } from "lucide-react";
import { useHaptics } from "@/hooks/useHaptics";
import { sceneStagger, sceneItem } from "@/lib/motion";
import { GuestOfferCard } from "@/components/native/guest/GuestOfferCard";

// Bei Bewegungsarmut zeigt jede Karte sofort ihren Endzustand statt zu
// wandern — `useAmbientMotion` waere hier falsch (siehe Kopfkommentar in
// lib/motion.ts), der richtige Riegel ist `useReducedMotion()`.
const staggerStill: Variants = { initial: {}, animate: {} };
const itemStill: Variants = {
  initial: { opacity: 1 },
  animate: { opacity: 1 },
};

export function GuestHomeView() {
  const { t } = useTranslation();
  const { marketplaceOff } = useAppSwitches();
  const navigate = useNavigate();
  const haptics = useHaptics();
  const reduce = useReducedMotion();

  const go = (path: string) => {
    haptics.light();
    navigate(path);
  };

  return (
    <div className="relative h-full overflow-y-auto native-scroll safe-top pb-tabbar">
      <SmartHome />
      <motion.div
        className="mx-auto max-w-[620px] px-5 pb-3"
        variants={reduce ? staggerStill : sceneStagger}
        initial="initial"
        animate="animate"
      >
        {!marketplaceOff && (
          <motion.div variants={reduce ? itemStill : sceneItem}>
            <GuestOfferCard
              onClick={() => go("/marketplace")}
              eyebrow={t("native.home.guest.marketplaceEyebrow")}
              title={t("native.home.guest.marketplaceTitle")}
              subtitle={t("native.home.guest.marketplaceSub")}
              gradient="bg-gradient-to-br from-[#302444] to-[#24203a]"
              icon={Store}
              iconGradient="bg-white/20 backdrop-blur"
            />
          </motion.div>
        )}
      </motion.div>

      {/* Ruhiger Hinweis statt Anmelde-Huerde */}
      <motion.button
        onClick={() => go("/auth")}
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.16 }}
        className="mx-5 mb-8 flex items-start gap-2.5 rounded-2xl border border-dashed border-border bg-foreground/[0.03] px-4 py-3.5 text-left"
      >
        <LogIn className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
        <p className="text-xs leading-snug text-muted-foreground">
          {t("native.home.guest.noAccountNote")}{" "}
          <span className="font-semibold text-primary">
            {t("native.home.guest.signInLink")}
          </span>
        </p>
      </motion.button>
    </div>
  );
}
