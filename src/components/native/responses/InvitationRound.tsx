import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Gamepad2 } from 'lucide-react';
import { invitationRound } from '@/lib/invitation-round';
import type { CustomQuestion } from '@/lib/survey-config';
import type { ResponseRow } from './responseHelpers';
import { PartySheet } from '../party/PartySheet';

export function InvitationRound({questions,responses}:{questions:CustomQuestion[]; responses:ResponseRow[]}) {
  const { t }=useTranslation();
  const [open,setOpen]=useState(false);
  const [guess,setGuess]=useState<number>();
  const quiz=invitationRound(questions,responses);
  if(!quiz) return null;
  const total=quiz.counts[0]+quiz.counts[1];
  return <>
    <button type="button" className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-primary p-4 text-start font-semibold text-primary-foreground"
      onClick={()=>{setGuess(undefined);setOpen(true);}}><Gamepad2/>{t('evening.playQuiz')}</button>
    <PartySheet open={open} onClose={()=>setOpen(false)} title={t('evening.playQuiz')}>
      <p className="text-sm text-white/75">{t('evening.guess')}</p>
      <h3 className="my-5 text-2xl font-black">{quiz.title}</h3>
      {quiz.options.map((label,i)=><button type="button" key={label} disabled={guess!==undefined}
        onClick={()=>setGuess(i)} aria-pressed={guess===i}
        className="relative my-3 flex w-full items-center justify-between gap-3 overflow-hidden rounded-2xl border border-white/20 p-5 text-start font-bold aria-pressed:border-[#8ff5ff]">
        <span className="absolute inset-y-0 start-0 bg-violet-500/45 motion-safe:transition-[width] motion-safe:duration-500"
          style={{width:guess===undefined?'0%':100*quiz.counts[i]/total+'%'}} />
        <span className="relative break-words">{label}</span>
        {guess!==undefined && <strong className="relative">{quiz.counts[i]}</strong>}
      </button>)}
      <p role="status" className="my-3 text-center font-bold text-[#8ff5ff]">{guess!==undefined &&
        (quiz.counts[0]===quiz.counts[1]?t('evening.tie'):t('evening.majority')+' · '+quiz.options[Number(quiz.counts[1]>quiz.counts[0])])}</p>
    </PartySheet>
  </>;
}
