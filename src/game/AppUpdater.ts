import { APP_BUILD_ID, APP_VERSION, MANDATORY_UPDATE_HOURS, MANDATORY_UPDATE_MS } from './version';

export interface VersionInfo {
  version: string;
  buildId: string;
  releasedAt: string;
  mandatoryAfterHours: number;
  notesAr: string;
  notesEn: string;
  appUrl: string;
}

export interface UpdateState {
  currentVersion: string;
  currentBuildId: string;
  latestVersion: string;
  latestBuildId: string;
  updateAvailable: boolean;
  mandatory: boolean;
  remainingMs: number;
  notesAr: string;
  notesEn: string;
  checking: boolean;
}

const DETECTED_AT_KEY = 'hamousa_update_detected_at';
const DETECTED_VER_KEY = 'hamousa_update_detected_ver';

function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x > y) return 1;
    if (x < y) return -1;
  }
  return 0;
}

/**
 * Unregisters any previously installed PWA Service Worker so browsers cleanly switch
 * to standard live website mode (zero stale caches, always loads latest website).
 */
export async function cleanupLegacyServiceWorkers(): Promise<void> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map((r) => r.unregister()));
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k.startsWith('hamousa-app-cache-')).map((k) => caches.delete(k))
      );
    }
  } catch {
    // Ignore cleanup errors
  }
}

export async function checkServerVersion(): Promise<UpdateState> {
  const base: UpdateState = {
    currentVersion: APP_VERSION,
    currentBuildId: APP_BUILD_ID,
    latestVersion: APP_VERSION,
    latestBuildId: APP_BUILD_ID,
    updateAvailable: false,
    mandatory: false,
    remainingMs: MANDATORY_UPDATE_MS,
    notesAr: '',
    notesEn: '',
    checking: false,
  };
  const fetchJson = async (url: string): Promise<VersionInfo | null> => {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) return null;
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) return null;
      return (await res.json()) as VersionInfo;
    } catch {
      return null;
    }
  };

  try {
    const info =
      (await fetchJson(`./api/version?t=${Date.now()}`)) ??
      (await fetchJson(`./version.json?t=${Date.now()}`));
    if (!info) return base;

    const newer =
      compareVersions(info.version, APP_VERSION) > 0 ||
      (info.version === APP_VERSION && Boolean(info.buildId) && info.buildId !== APP_BUILD_ID);

    if (!newer) {
      window.localStorage.removeItem(DETECTED_AT_KEY);
      window.localStorage.removeItem(DETECTED_VER_KEY);
      return { ...base, latestVersion: info.version, latestBuildId: info.buildId };
    }

    const storedVer = window.localStorage.getItem(DETECTED_VER_KEY);
    let detectedAt = Number(window.localStorage.getItem(DETECTED_AT_KEY) || 0);
    if (!detectedAt || storedVer !== `${info.version}|${info.buildId}`) {
      detectedAt = Date.now();
      window.localStorage.setItem(DETECTED_AT_KEY, String(detectedAt));
      window.localStorage.setItem(DETECTED_VER_KEY, `${info.version}|${info.buildId}`);
    }

    const graceMs = (info.mandatoryAfterHours || MANDATORY_UPDATE_HOURS) * 60 * 60 * 1000;
    const elapsed = Math.max(0, Date.now() - detectedAt);
    const remainingMs = Math.max(0, graceMs - elapsed);

    return {
      currentVersion: APP_VERSION,
      currentBuildId: APP_BUILD_ID,
      latestVersion: info.version,
      latestBuildId: info.buildId,
      updateAvailable: true,
      mandatory: false,
      remainingMs,
      notesAr: info.notesAr || '',
      notesEn: info.notesEn || '',
      checking: false,
    };
  } catch {
    return base;
  }
}

export async function forceUpdateNow(): Promise<void> {
  try {
    window.localStorage.removeItem(DETECTED_AT_KEY);
    window.localStorage.removeItem(DETECTED_VER_KEY);
    await cleanupLegacyServiceWorkers();
  } catch {
    // Proceed to hard reload
  }
  const url = new URL(window.location.href);
  url.searchParams.set('v', String(Date.now()));
  window.location.replace(url.toString());
}
