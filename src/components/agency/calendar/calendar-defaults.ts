export type DateRangePreset = "all" | "today" | "this-week" | "this-month" | "upcoming" | "past";

export interface CalendarFilterState {
  service: string;           // "all" or service_id
  guide: string;             // "all" | "unassigned" | guide_id
  status: string;            // "all" | booking_status
  source: string;            // "all" | "marketplace" | "manual"
  dateRange: DateRangePreset; // date filter chip
  customerSearch: string;    // free text
  onlyConflicts: boolean;    // show only bookings with conflicts
}

export const DEFAULT_FILTERS: CalendarFilterState = {
  service: "all",
  guide: "all",
  status: "all",
  source: "all",
  dateRange: "all",
  customerSearch: "",
  onlyConflicts: false,
};
