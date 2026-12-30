import type { CustomQuestion } from './survey-config';

export const invitationQuestionId = 'eventbliss_group_quiz';
type Answer = { attendance: string; meta?: {custom_answers?: Record<string, string | boolean>} | null };

// Only the dedicated opt-in question can enter a round. Never surface custom
// free text, identities, or answers about food, budget or health.
export function invitationRound(questions: CustomQuestion[], responses: Answer[]) {
  const q = questions.find(q=>q.id===invitationQuestionId && q.type==='radio' && !q.required);
  if (!q?.options || q.options.length!==2 || new Set(q.options).size!==2) return null;
  const counts=[0,0];
  for (const response of responses) {
    if (response.attendance==='no') continue;
    const value=response.meta?.custom_answers?.[q.id];
    const index=typeof value==='string'?q.options.indexOf(value):-1;
    if (index!==-1) counts[index]++;
  }
  if (counts[0]+counts[1]<3) return null;
  return { title:q.label, options:q.options, counts };
}
