import type { ComponentProps } from "react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

// Keep the control compact at large text sizes. Both the label and the
// extended hit area of the switch remain at least 48px tall.
export function SettingSwitch({ label, id, ...props }: ComponentProps<typeof Switch> & { id: string; label: string }) {
  return <div className="flex items-center gap-[12px]">
    <Label htmlFor={id} className="flex min-h-[48px] min-w-0 flex-1 cursor-pointer items-center py-2 leading-snug">
      {label}
    </Label>
    <Switch {...props} id={id} dir="ltr"
      className="relative h-[24px] w-[44px] scroll-mb-28 before:absolute before:-inset-x-[2px] before:-inset-y-[12px] data-[state=unchecked]:bg-foreground/50 [&>span]:size-[20px] [&>span[data-state=checked]]:translate-x-[20px] motion-reduce:[&>span]:transition-none" />
  </div>;
}
