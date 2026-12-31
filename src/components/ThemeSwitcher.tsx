import { Check, Moon, Sun, Sparkles, Monitor } from "lucide-react";
import { appDesigns } from "@/lib/app-designs";
import { useTheme } from "next-themes";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const themes = [
  { value: "system", icon: Monitor, labelKey: "theme.system", descKey: "theme.systemDesc" },
  { value: "dark", icon: Moon, labelKey: "theme.dark", descKey: "theme.darkDesc" },
  { value: "light", icon: Sun, labelKey: "theme.light", descKey: "theme.lightDesc" },
  { value: "rose", icon: Sparkles, labelKey: "theme.rose", descKey: "theme.roseDesc" },
  ...appDesigns.filter(d => d.label.startsWith('evening.')).map(d => ({
    value: d.id, icon: Sparkles, labelKey: d.label, descKey: ''
  })),
] as const;

export function ThemeSwitcher() {
  const { t } = useTranslation();
  const { theme, setTheme } = useTheme();

  const currentTheme = themes.find((th) => th.value === theme) || themes[0];
  const CurrentIcon = currentTheme.icon;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-12 w-12">
          <CurrentIcon className="h-4 w-4" />
          <span className="sr-only">{t("theme.title", "Theme")}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60 max-w-[90vw]">
        {themes.map((th) => {
          const Icon = th.icon;
          return (
            <DropdownMenuItem
              key={th.value}
              onClick={() => setTheme(th.value)}
              className={`flex items-center gap-3 min-h-12 cursor-pointer ${theme === th.value ? "bg-primary/10 text-primary" : ""}`}
            >
              <Icon className="h-4 w-4" />
              <div className="flex flex-col">
                <span className="font-medium">{t(th.labelKey, th.value)}</span>
                {th.descKey && <span className="text-xs text-current">{t(th.descKey, "")}</span>}
              </div>
              {theme === th.value && <Check size={16} className="ms-auto" aria-hidden />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
