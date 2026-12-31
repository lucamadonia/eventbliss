import { BedDouble, Bus, Camera, Leaf, MapPin, PartyPopper, Target, Utensils } from "lucide-react";
import { activityCategory } from "@/lib/schedule-utils";

const icons = {
  activity: Target, food: Utensils, transport: Bus, accommodation: BedDouble,
  party: PartyPopper, sightseeing: Camera, relaxation: Leaf, other: MapPin,
};

export function ScheduleIcon({ category }: { category: string }) {
  const Icon = icons[activityCategory(category)];
  return <Icon size={18} strokeWidth={1.5} aria-hidden />;
}
