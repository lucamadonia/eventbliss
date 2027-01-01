import { useHeadUpParty } from "./useHeadUpSession";
/**
 * useHeadUpParty — Party-Play-Schicht fuer HEAD UP: Weitergabe des Host-Handys
 * an 🔁-Gaeste, gemeinsamer Phasenwechsel und TV-Zusatzdaten. Ohne `online`
 * (lokales Spiel) ist alles neutral: kein Weitergeben, kein Vorlauf, keine Sperre.
 */
import { useMemo, useState } from "react";
import { Smartphone } from "lucide-react";

import { playerGlow } from "@/lib/party-motion";
import type { OnlineGameProps } from "../multiplayer/OnlineGameTypes";
import { useSeatHandover } from "../multiplayer/useGuestHandover";
import { localActiveSeats } from "../ui/guest-handover";
import { serverClock } from "../party/scene-clock";
import { planPhaseStart } from "../party/phase-gate";
import { usePhaseGate } from "../party/usePhaseGate";
import {
  actorControls, headUpActiveSeat, headUpInputDelayMs, headUpPhaseLeadMs, headUpTvSeats, isLocalActor, type HeadUpScreen,
} from "./party-play";

/** Transparente Eingabesperre waehrend des Einblend-Takts (unter der Weitergabe, z-90). */
export function PhaseInputGate({ open }: { open: boolean }) {
  return open ? null : <div data-testid="phase-input-gate" aria-hidden className="fixed inset-0 z-[80]" />;
}

/** Buehne „Bereit“ (Design §9.1): wer dran ist, gross mit eigenem Licht; lokal das bekannte Handy-Symbol. */
export function HeadUpReadyStage({ name, seat }: { name: string; seat?: { avatar?: string; color?: string } }) {
  if (!seat) {
    return <>
      <p className="text-sm font-bold text-[#df8eff]">{name}</p>
      <Smartphone className="h-20 w-20 text-[#df8eff]" strokeWidth={1} aria-hidden="true" />
    </>;
  }
  const color = seat.color || "#df8eff";
  return (
    <div className="relative flex w-full flex-col items-center gap-3 py-2" data-testid="headup-actor-stage">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-10 h-56" style={{ background: `radial-gradient(circle at 50% 40%, ${color}2e 0%, transparent 65%)` }} />
      <span className="relative flex h-24 w-24 items-center justify-center rounded-full text-5xl" style={{ background: `linear-gradient(145deg, ${color}3d, ${color}12)`, boxShadow: playerGlow(color, "active") }} aria-hidden>
        {seat.avatar || name.slice(0, 1).toUpperCase()}
      </span>
      <p className="relative font-game font-black leading-none tracking-tight text-white" style={{ fontSize: "clamp(2.25rem, 10vw, 3.5rem)" }}>{name}</p>
    </div>
  );
}
