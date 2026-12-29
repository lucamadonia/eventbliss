import type { ButtonHTMLAttributes, CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { MotionConfig } from 'framer-motion';
import './game-stage.css';

export interface GameTheme { background: string; surface: string; accent: string; secondary: string; motif: string; }
const themes: Record<string, GameTheme> = {
  'bomb': { background: '#180d1c', surface: '#31182b', accent: '#ff9957', secondary: '#ff5476', motif: 'M20 24 31 9 29 20 38 20 24 39 28 24Z' },
  'headup': { background: '#100e29', surface: '#271c48', accent: '#c1a0ff', secondary: '#70f7dd', motif: 'M14 30 24 20 34 30 M14 22 24 12 34 22' },
  'taboo': { background: '#08172b', surface: '#142c4b', accent: '#54eaff', secondary: '#ff758f', motif: 'M16 16 32 32 M32 16 16 32' },
  'category': { background: '#1c1219', surface: '#382322', accent: '#ffc85e', secondary: '#fd7b5d', motif: 'M16 17H34M14 25H31M12 33H27' },
  'hochstapler': { background: '#0b1021', surface: '#202539', accent: '#fbc164', secondary: '#b298ff', motif: 'M12 24Q24 9 36 24Q24 39 12 24ZM21 24a3 3 0 1 0 6 0a3 3 0 1 0-6 0' },
  'drueck-das-wort': { background: '#0e171c', surface: '#1e3031', accent: '#bdff6c', secondary: '#54e5ff', motif: 'M13 16H35V32H13ZM19 26H29' },
  'wo-ist-was': { background: '#071b23', surface: '#113541', accent: '#5af0be', secondary: '#ffc966', motif: 'M24 13a11 11 0 1 0 .1 0M24 10v7m0 14v7M10 24h7m14 0h7' },
  'split-quiz': { background: '#0c1230', surface: '#192d56', accent: '#84bdff', secondary: '#ffa361', motif: 'M14 14H28L14 33ZM34 14V33H20Z' },
  'geteilt-gequizzt': { background: '#0f1028', surface: '#262447', accent: '#8fefee', secondary: '#d990ff', motif: 'M19 16a8 8 0 1 0 .1 0M29 16a8 8 0 1 0 .1 0' },
  'schnellzeichner': { background: '#141128', surface: '#292345', accent: '#ffb25f', secondary: '#79e5ff', motif: 'M12 28Q24 4 25 17T36 21M15 33 32 29' },
  'wahrheit-pflicht': { background: '#210e24', surface: '#391639', accent: '#ff82be', secondary: '#a2f9ed', motif: 'M24 34 14 23C8 13 20 11 24 17C28 11 40 13 34 23Z' },
  'this-or-that': { background: '#0d0e21', surface: '#1d2040', accent: '#ff799d', secondary: '#62e7ff', motif: 'M22 14 15 34M33 14 26 34' },
  'wer-bin-ich': { background: '#18102d', surface: '#302050', accent: '#ffcb58', secondary: '#c49bff', motif: 'M17 20a7 7 0 1 1 11 5Q24 27 24 30M24 35v.5' },
  'emoji-raten': { background: '#19102a', surface: '#362046', accent: '#ffdf54', secondary: '#ffa1c7', motif: 'M16 26Q24 38 32 26M20 18v2M28 18v2' },
  'fake-or-fact': { background: '#0e1529', surface: '#1a2949', accent: '#62f2c0', secondary: '#ff798c', motif: 'M11 18 15 22 22 14M25 25 34 34M34 25 25 34' },
  'story-builder': { background: '#1b1325', surface: '#362444', accent: '#ffd494', secondary: '#9bf6cb', motif: 'M13 15Q19 14 24 18Q29 14 35 15V31Q29 30 24 34Q18 30 13 31ZM24 18V34' },
  'flaschendrehen': { background: '#0b1720', surface: '#113337', accent: '#79f5bd', secondary: '#f48dcb', motif: 'M31 17a10 10 0 1 0 2 11M31 10V18H23' },
  'ohrwurm': { background: '#180c27', surface: '#371646', accent: '#ff88e7', secondary: '#66f3ff', motif: 'M20 31V17L32 14V28M20 31a4 3 0 1 0-8 0a4 3 0 1 0 8 0M32 28a4 3 0 1 0-8 0a4 3 0 1 0 8 0' },
  'hitbuzzer': { background: '#0d0920', surface: '#231337', accent: '#df8eff', secondary: '#8ff5ff', motif: 'M12 22v5m6-10v14m6-20v26m6-20v14m6-9v5' },
  'closeenough': { background: '#0c142e', surface: '#1e2d54', accent: '#a6beff', secondary: '#71f5de', motif: 'M12 30a12 12 0 0 1 24 0M24 30 30 21M24 30h.1' },
  'pixeljagd': { background: '#0a1229', surface: '#16284a', accent: '#62dcff', secondary: '#ffdf68', motif: 'M14 14H24V24H34V34H24V24H14Z' },
  'pantomime': { background: '#210d23', surface: '#441939', accent: '#ff96cb', secondary: '#ffcf6f', motif: 'M24 12 27 21 36 24 27 27 24 36 21 27 12 24 21 21Z' },
  'brew': { background: '#181021', surface: '#35243a', accent: '#ffbc63', secondary: '#6df9de', motif: 'M17 20H29V34H17ZM29 22H34V29H29M20 14v2M26 12v4' },
};
const aliases: Record<string, string> = { impostor:'hochstapler', wordpress:'drueck-das-wort', findit:'wo-ist-was', splitquiz:'split-quiz', sharedquiz:'geteilt-gequizzt', quickdraw:'schnellzeichner', truthdare:'wahrheit-pflicht', thisorthat:'this-or-that', whoami:'wer-bin-ich', emojiguess:'emoji-raten', fakeorfact:'fake-or-fact', storybuilder:'story-builder', bottlespin:'flaschendrehen' };
export function canonicalGameId(id: string) { return aliases[id] ?? id; }
export function getGameTheme(id: string): GameTheme { return themes[canonicalGameId(id)] ?? themes.closeenough; }
export function gameStageStyle(id: string): CSSProperties {
  const theme=getGameTheme(id);
  const tile = `<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 48 48"><path d="${theme.motif}" fill="none" stroke="${theme.accent}" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.6"/></svg>`;
  return { '--stage-motif': 'url("data:image/svg+xml,' + encodeURIComponent(tile) + '")', '--stage-bg':theme.background,'--stage-surface':theme.surface,'--stage-accent':theme.accent,'--stage-secondary':theme.secondary,'--stage-ink':'#f5f2e9','--stage-muted':'#b5bdbe' } as CSSProperties;
}

/** Presentation only. Game ownership, clocks and private state stay in each game. */
export function GameStage({gameId,children,className,style,...props}:HTMLAttributes<HTMLDivElement>&{gameId:string}) {
  return <MotionConfig reducedMotion="user"><div {...props} data-game-stage={canonicalGameId(gameId)} className={cn('game-stage',className)} style={{...gameStageStyle(gameId),...style}}>{children}</div></MotionConfig>;
}
export function StageHeader({title,eyebrow,subtitle,leading,trailing,progress,className}:{title:ReactNode;eyebrow?:ReactNode;subtitle?:ReactNode;leading?:ReactNode;trailing?:ReactNode;progress?:{value:number;total:number};className?:string}) {
  return <header className={cn('stage-header',className)}>
    {(leading||trailing)&&<div className="stage-header-tools"><div>{leading}</div><div>{trailing}</div></div>}
    {eyebrow&&<p className="stage-eyebrow">{eyebrow}</p>}
    <h1 className="stage-title">{title}</h1>
    {subtitle&&<div className="stage-subtitle">{subtitle}</div>}
    {progress&&<div className="stage-progress" role="progressbar" aria-valuemin={0} aria-valuemax={Math.max(1,progress.total)} aria-valuenow={Math.max(0,Math.min(progress.value,progress.total))}><span style={{width:`${Math.max(0,Math.min(100,progress.value/Math.max(1,progress.total)*100))}%`}} /></div>}
  </header>;
}
export function StagePanel({tone='solid',className,...props}:HTMLAttributes<HTMLDivElement>&{tone?:'solid'|'paper'|'quiet'|'accent'}) {
  return <div {...props} className={cn('stage-panel',`stage-panel--${tone}`,className)} />;
}
export function StageAction({variant='primary',className,type='button',...props}:ButtonHTMLAttributes<HTMLButtonElement>&{variant?:'primary'|'secondary'|'danger'|'ghost'}) {
  return <button {...props} type={type} className={cn('stage-action',`stage-action--${variant}`,className)} />;
}
export function StageFooter({className,...props}:HTMLAttributes<HTMLDivElement>) { return <div {...props} className={cn('stage-footer',className)} />; }
