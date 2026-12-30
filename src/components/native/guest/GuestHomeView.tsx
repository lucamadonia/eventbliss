import { SmartHome } from "../SmartHome";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAppSwitches } from "@/hooks/useAppSwitches";
import { Store } from "lucide-react";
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
    <div className="home-page relative native-scroll safe-top">
      <SmartHome guest />
      {!marketplaceOff && (
        <motion.div
          className="home-market"
          variants={reduce ? staggerStill : sceneStagger}
          initial="initial"
          animate="animate"
        >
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
        </motion.div>
      )}
    </div>
  );
}
