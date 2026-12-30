import { Check, LoaderCircle } from 'lucide-react';
import { DuelArt } from './DuelArt';

type Choice = 'A' | 'B';
interface Props {
  a: string;
  b: string;
  choose: (choice: Choice) => void;
  locked: boolean;
  selected?: Choice;
  pending?: Choice;
  label: string;
}

export function DuelBallot({ a, b, choose, locked, selected, pending, label }: Props) {
  return (
    <div className="duel-ballot" data-answered={!!(selected || pending)}>
      {(['A', 'B'] as const).map(side => {
        const option = side === 'A' ? a : b;
        const active = (selected ?? pending) === side;
        return (
          <button type="button" key={side} className="duel-option" data-side={side}
            data-testid={`duel-choice-${side}`} data-selected={active} disabled={locked}
            aria-label={`${label}: ${option}`} aria-pressed={selected === side}
            onClick={() => choose(side)}>
            <span className="duel-option-copy">
              <span className="duel-word" data-length={option.length > 18 ? 'long' : option.length > 6 ? 'medium' : 'short'} dir="auto">{option}</span>
              <span className="duel-radio" aria-hidden="true">
                {active && (selected ? <Check strokeWidth={3.5} /> : <LoaderCircle className="motion-safe:animate-spin" />)}
              </span>
            </span>
            <span className="duel-sticker" aria-hidden="true"><DuelArt side={side} option={option} /></span>
          </button>
        );
      })}
      <span className="duel-divider" aria-hidden="true">VS</span>
    </div>
  );
}
