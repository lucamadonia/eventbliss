import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import AIChatInput from "@/components/dashboard/AIChatInput";

// Keep the hook dispatcher shared with the renderer on Windows pnpm junctions.
vi.mock("react", async () => {
  const { createRequire } = await import("node:module");
  const fromHere = createRequire(import.meta.url);
  const fromRenderer = createRequire(fromHere.resolve("react-dom/server"));
  const React = fromRenderer("react");
  return { ...React, default: React };
});

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("framer-motion", () => ({
  motion: {
    button: (props: ComponentProps<"button">) => createElement("button", {
      "aria-label": props["aria-label"], "aria-busy": props["aria-busy"],
      disabled: props.disabled, children: props.children,
    }),
  },
}));

it.each([
  { value: "", isLoading: false, disabled: true },
  { value: "When?", isLoading: false, disabled: false },
  { value: "When?", isLoading: true, disabled: true },
])("keeps the mobile question button named when $value, busy=$isLoading", ({ value, isLoading, disabled }) => {
  const html = renderToStaticMarkup(createElement(AIChatInput, {
    value, isLoading, onChange: vi.fn(), onSubmit: vi.fn(),
  }));
  const button = html.match(/<button[^>]*aria-label="dashboard\.ai\.ask"[^>]*>/)?.[0];
  expect(button).toContain(`aria-busy="${isLoading}"`);
  expect(button?.includes(" disabled=")).toBe(disabled);
});
