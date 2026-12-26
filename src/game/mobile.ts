export function viewportSize(): { w: number; h: number } {
  const vv = window.visualViewport;
  return {
    w: Math.round(vv?.width ?? window.innerWidth),
    h: Math.round(vv?.height ?? window.innerHeight),
  };
}

export function isPortraitPhone(): boolean {
  const { w, h } = viewportSize();
  return h > w && Math.min(w, h) <= 640;
}

export function isLandscapePhone(): boolean {
  const { w, h } = viewportSize();
  return w >= h && h <= 500 && w <= 1100;
}

export function wantsTouchUi(usingTouch: boolean): boolean {
  if (usingTouch) return true;
  if (window.matchMedia("(pointer: coarse)").matches) return true;
  return isLandscapePhone() || isPortraitPhone();
}

export async function lockLandscapePlay(): Promise<void> {
  const touchLike =
    window.matchMedia("(pointer: coarse)").matches ||
    navigator.maxTouchPoints > 0 ||
    isPortraitPhone() ||
    isLandscapePhone();
  if (!touchLike) return;
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    await orientation.lock?.("landscape");
  } catch {
    /* iOS Safari and some browsers reject orientation lock */
  }
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen?.();
    }
  } catch {
    /* fullscreen is optional */
  }
}
