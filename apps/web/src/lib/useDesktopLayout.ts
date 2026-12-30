import { useSyncExternalStore } from 'react';

const DESKTOP_LAYOUT_MEDIA = '(min-width: 80rem)';

function subscribeDesktop(callback: () => void) {
  const media = window.matchMedia(DESKTOP_LAYOUT_MEDIA);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}

function isDesktop() {
  return window.matchMedia(DESKTOP_LAYOUT_MEDIA).matches;
}

export function useDesktopLayout() {
  return useSyncExternalStore(subscribeDesktop, isDesktop, () => false);
}
