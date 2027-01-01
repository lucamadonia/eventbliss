import { type SelectOption, type ActivityOption, DEFAULT_SURVEY_CONFIG } from "@/lib/survey-config";
import { type DateRangeBlock } from "@/components/dashboard/DateRangeBlockEditor";

export interface QuestionsOptions {
  date_range_blocks: DateRangeBlock[];
  attendance_options: SelectOption[];
  duration_options: SelectOption[];
  budget_options: SelectOption[];
  destination_options: SelectOption[];
  travel_options: SelectOption[];
  fitness_options: SelectOption[];
  alcohol_options: SelectOption[];
  activity_options: ActivityOption[];
}

const cloneArr = <T,>(a: T[]): T[] => JSON.parse(JSON.stringify(a));

/** Fresh, fully-defaulted answer options (parents use this to seed state). */
export const defaultQuestionsOptions = (): QuestionsOptions => ({
  date_range_blocks: [],
  attendance_options: cloneArr(DEFAULT_SURVEY_CONFIG.attendance_options),
  duration_options: cloneArr(DEFAULT_SURVEY_CONFIG.duration_options),
  budget_options: cloneArr(DEFAULT_SURVEY_CONFIG.budget_options),
  destination_options: cloneArr(DEFAULT_SURVEY_CONFIG.destination_options),
  travel_options: cloneArr(DEFAULT_SURVEY_CONFIG.travel_options),
  fitness_options: cloneArr(DEFAULT_SURVEY_CONFIG.fitness_options),
  alcohol_options: cloneArr(DEFAULT_SURVEY_CONFIG.alcohol_options),
  activity_options: cloneArr(DEFAULT_SURVEY_CONFIG.activity_options),
});

/** Flatten the editable options into the `settings` shape the survey form reads. */
export function questionsOptionsToSettings(o: QuestionsOptions): Record<string, unknown> {
  const date_blocks: Record<string, string> = {};
  const date_warnings: Record<string, string> = {};
  o.date_range_blocks.forEach((b) => {
    date_blocks[b.key] = b.label || `${b.start} – ${b.end}`;
    if (b.warning) date_warnings[b.key] = b.warning;
  });
  return {
    date_blocks,
    date_warnings,
    date_ranges: o.date_range_blocks,
    attendance_options: o.attendance_options,
    duration_options: o.duration_options,
    budget_options: o.budget_options,
    destination_options: o.destination_options,
    travel_options: o.travel_options,
    fitness_options: o.fitness_options,
    alcohol_options: o.alcohol_options,
    activity_options: o.activity_options,
  };
}
