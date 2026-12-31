import type { DashboardPermissions } from "@/hooks/useEvent";

/** Native uses German section IDs. Web permissions continue to come from allowedTabs. */
export function nativeSectionVisible(id: string, hidden: readonly string[], organizer: boolean, permissions: DashboardPermissions) {
  if (hidden.includes(id)) return false;
  if (organizer) return true;
  if (id === "formular" || id === "einstellungen") return permissions.can_edit_settings;
  if (id === "antworten") return permissions.can_view_responses;
  if (id === "ausgaben") return permissions.can_add_expenses || permissions.can_view_all_expenses;
  return true;
}

/** Selection and mounting must both follow the current list of permitted areas. */
export function resolveSection<T extends string>(allowed: readonly T[], requested: string | null | undefined): T | undefined {
  return allowed.find(id => id === requested) ?? allowed[0];
}

export function keptSections<T extends { id: string }>(allowed: readonly T[], visits: ReadonlySet<string>, active: string | undefined) {
  return allowed.filter(tab => tab.id === active || visits.has(tab.id));
}

/** Move only the rail. Viewport coordinates work with negative scrollLeft in RTL too. */
export function railOffset(rail: Pick<DOMRect, "left" | "right">, item: Pick<DOMRect, "left" | "right">) {
  if (item.left < rail.left) return item.left - rail.left;
  if (item.right > rail.right) return item.right - rail.right;
  return 0;
}
