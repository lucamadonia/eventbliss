import { PartyPopper, Compass, Gift, Lightbulb, MapPin, Martini, Music2, Shirt, Utensils, type LucideIcon } from "lucide-react";
import type { PinCategory } from "@/hooks/useIdeaBoard";
import { cn } from "@/lib/utils";

const icons: Record<PinCategory, LucideIcon> = {
  deko: PartyPopper, outfit: Shirt, food: Utensils, drinks: Martini, activity: Compass,
  location: MapPin, gift: Gift, playlist: Music2, other: Lightbulb,
};

export function IdeaCategoryIcon({ category, className }: { category: PinCategory; className?: string }) {
  const Icon = icons[category] || Lightbulb;
  return <Icon className={cn("size-5 shrink-0", className)} strokeWidth={1.5} aria-hidden="true" />;
}
