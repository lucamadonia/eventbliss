import { useMemo, useState } from "react";
import type { OnlineGameProps } from "../multiplayer/OnlineGameTypes";
import { useSeatHandover } from "../multiplayer/useGuestHandover";
import { localActiveSeats } from "../ui/guest-handover";
import { serverClock } from "../party/scene-clock";
import { planPhaseStart } from "../party/phase-gate";
import { usePhaseGate } from "../party/usePhaseGate";
import { actorControls, headUpActiveSeat, headUpInputDelayMs, headUpPhaseLeadMs, headUpTvSeats, isLocalActor, type HeadUpScreen } from "./party-play";

export function useHeadUpParty(online: OnlineGameProps | undefined, screen: HeadUpScreen, currentRound: number, actorId: string | false, order: string[]) {
  const seats = useMemo(() => (online ? localActiveSeats(online) : null), [online]);
  const localActor = isLocalActor(seats, actorId);
  const handover = useSeatHandover(online, headUpActiveSeat(!!online, screen, actorId));
  const controls = actorControls({
    online: !!online, myPlayerId: online?.myPlayerId, actorId, localActor,
    handoverIdle: handover.state.status === "idle", activeGuest: handover.activeGuest,
  });

  // Gemeinsamer Start jeder Phase (Serverzeit): der Host plant, Handys bekommen
  // ihn im Snapshot, der TV ueber die Bridge.
  const [remotePhaseStartsAt, setRemotePhaseStartsAt] = useState<number | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const planned = useMemo(() => (online ? planPhaseStart(serverClock, headUpPhaseLeadMs(screen)) : serverClock.now()), [screen, currentRound]);
  const phaseStartsAt = online && !online.isHost ? remotePhaseStartsAt : planned;
  const gate = usePhaseGate(screen, online ? phaseStartsAt : null, { inputDelayMs: headUpInputDelayMs(screen) });

  const actorSeat = online && typeof actorId === "string" ? online.players.find((p) => p.id === actorId) : undefined;
  const tvSeats = useMemo(() => (online ? headUpTvSeats(order, online.players) : []), [online, order]);
  return { handover, localActor, controls, phaseStartsAt, setRemotePhaseStartsAt, gate, actorSeat, tvSeats };
}
