import { resolveSeatAvatar } from "./seat-avatar-resolve";
import { useControllerParty } from "../party/controller-session";

/** Hook form: resolves against the live controller-party roster. */
export function useSeatAvatar(): (avatar: string | undefined, id: string) => string {
  const members = useControllerParty().data?.members ?? [];
  return (avatar, id) => resolveSeatAvatar(avatar, id, members);
}
