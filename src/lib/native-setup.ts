import { StatusBar, Style } from "@capacitor/status-bar";
import { App } from "@capacitor/app";
import { Keyboard, KeyboardResize } from "@capacitor/keyboard";
import { Capacitor } from "@capacitor/core";
import { isAndroid, isNative } from "./platform";
import { runBackGuards } from "./back-guard";
import { currentDesign } from "./app-designs";

export function updateStatusBar(design?: string) {
  const { dark } = currentDesign(design);
  return StatusBar.setStyle({ style: dark == null ? Style.Default : dark ? Style.Dark : Style.Light });
}

export async function initNativeSetup(): Promise<void> {
  if (!isNative()) return;

  // Mark the document so CSS can gate native-only styles
  document.documentElement.classList.add("capacitor-native");
  const android = isAndroid();
  document.documentElement.classList.toggle("capacitor-android", android);

  try {
    await StatusBar.setBackgroundColor({ color: "#1a1625" });
    // Edge-to-edge on both platforms — WebView draws under status bar
    await StatusBar.setOverlaysWebView({ overlay: true });
    // On Android the background call can reset icon contrast. Apply the
    // selected next-themes palette last, following the OS for "system".
    const theme = android ? localStorage.getItem("theme") : "dark";
    await updateStatusBar(theme ?? "system");
  } catch (e) {
    console.warn("StatusBar setup failed:", e);
  }

  // Web previews and older native shells can lack the optional keyboard bridge.
  // Never let listener registration interrupt the independent back handler.
  if (Capacitor.isPluginAvailable("Keyboard")) {
    try {
      await Keyboard.setResizeMode({ mode: KeyboardResize.Body });
      await Keyboard.setScroll({ isDisabled: false });
    } catch (e) {
      console.warn("Keyboard setup failed:", e);
    }

    void Keyboard.addListener("keyboardWillShow", (info) => {
      window.dispatchEvent(
        new CustomEvent("capacitor:keyboard", {
          detail: { visible: true, height: info.keyboardHeight },
        })
      );
    }).catch((error) =>
      console.warn("Keyboard show listener unavailable", error)
    );
    void Keyboard.addListener("keyboardWillHide", () => {
      window.dispatchEvent(
        new CustomEvent("capacitor:keyboard", {
          detail: { visible: false, height: 0 },
        })
      );
    }).catch((error) =>
      console.warn("Keyboard hide listener unavailable", error)
    );
  }

  App.addListener("backButton", ({ canGoBack }) => {
    // If a modal/sheet or a running game claims back, let it handle it first.
    // This used to read window.__modalStack inline, but nothing ever wrote to
    // that list — so the guard was dead code and hardware-back always popped
    // the route, killing an in-progress game. runBackGuards() walks the same
    // stack, which useBackGuard() now actually fills.
    if (runBackGuards()) return;

    if (canGoBack) {
      window.history.back();
    } else {
      App.exitApp();
    }
  });
}
