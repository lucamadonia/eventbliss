import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { SplashScreen } from "@capacitor/splash-screen";
import { isNative } from "@/lib/platform";
import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import {
  currentWebPlayer,
  useControllerParty,
} from "@/games/party/controller-session";
import { guestInvite, savedWebSeat } from "@/games/party/web-invitation";

const BrowserParty = lazy(() => import("./BrowserParty"));

/** Only the invited tab enters the guest flow. Ordinary web and native routes stay independent. */
export function BrowserPartyGate({
  children,
  game,
}: {
  children: ReactNode;
  game?: ReactNode;
}) {
  const { t } = useTranslation();
  const { pathname, search, hash } = useLocation();
  const code = /^\/party\/join\/([A-HJ-NP-Z2-9]{6})\/?$/i
    .exec(pathname)?.[1]
    ?.toUpperCase();
  const invite = guestInvite(hash);
  const [active, setActive] = useState(() => savedWebSeat()?.code);
  const params = new URLSearchParams(search);
  const inGame =
    !!active &&
    pathname.startsWith("/games/") &&
    params.get("room") === active &&
    params.get("party") === "true";
  const target =
    code && (invite || active === code)
      ? code
      : inGame || pathname === "/party/controllers"
      ? active
      : undefined;
  // A signed-in host scanning their own QR must keep the host controls.
  const controller = useControllerParty();
  const guestCode = controller.data && !currentWebPlayer() ? undefined : target;
  // This route replaces NativeApp, including SplashExperience. Release the OS
  // splash as soon as the guest screen or its loading fallback is mounted.
  useEffect(() => {
    if (guestCode && isNative()) {
      void SplashScreen.hide({ fadeOutDuration: 180 }).catch(() => undefined);
    }
  }, [guestCode]);
  if (!guestCode) return <>{children}</>;
  return (
    <Suspense
      fallback={
        <div
          role="status"
          className="grid min-h-dvh place-content-center justify-items-center gap-3 bg-[#0c0b21] text-white"
        >
          <Loader2 aria-hidden className="motion-safe:animate-spin" />
          {t("smartHost.connecting")}
        </div>
      }
    >
      <BrowserParty
        key={guestCode}
        code={guestCode}
        invite={invite}
        setActive={setActive}
      >
        {inGame ? game ?? children : null}
      </BrowserParty>
    </Suspense>
  );
}
