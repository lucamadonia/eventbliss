import { canonicalGameId, gameStageStyle } from "./game-theme";
export type { GameTheme } from "./game-theme";
import type { ButtonHTMLAttributes, CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { MotionConfig } from 'framer-motion';
import './game-stage.css';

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
