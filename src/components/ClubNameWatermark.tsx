import React, { useEffect, useMemo, useState } from 'react';
import { getClubLogoUrl, getClubVisualTheme } from '../utils/clubShields';

const STORAGE_KEY = 'aura_club_logo_cache_v1';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const NON_CLUB_REGEX = /^(other|free agent|other \/ free agent|unattached|ללא קבוצה|שחקן חופשי|אחר)$/i;

interface CachedLogoEntry {
  url: string | null;
  expiresAt: number;
}

const memoryLogoCache = new Map<string, CachedLogoEntry>();
const inFlightRequests = new Map<string, Promise<string | null>>();

function readStoredLogoCache(key: string): string | null | undefined {
  const mem = memoryLogoCache.get(key);
  if (mem && mem.expiresAt > Date.now()) {
    return mem.url;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as Record<string, CachedLogoEntry>;
    const entry = parsed?.[key];
    if (entry && typeof entry.expiresAt === 'number' && entry.expiresAt > Date.now()) {
      memoryLogoCache.set(key, entry);
      return entry.url;
    }
  } catch {
    // ignore storage read error
  }
  return undefined;
}

function writeStoredLogoCache(key: string, url: string | null): void {
  const entry: CachedLogoEntry = { url, expiresAt: Date.now() + CACHE_TTL_MS };
  memoryLogoCache.set(key, entry);
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed: Record<string, CachedLogoEntry> = raw ? JSON.parse(raw) : {};
    const now = Date.now();
    // Prune stale entries lightly
    const cleaned: Record<string, CachedLogoEntry> = {};
    for (const [k, v] of Object.entries(parsed || {})) {
      if (v && typeof v.expiresAt === 'number' && v.expiresAt > now) {
        cleaned[k] = v;
      }
    }
    cleaned[key] = entry;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
  } catch {
    // ignore storage write error
  }
}

async function fetchClubLogoFromApi(clubName: string): Promise<string | null> {
  const key = clubName.trim().toLowerCase();
  const existing = inFlightRequests.get(key);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const res = await fetch(`/api/club-logo?name=${encodeURIComponent(clubName.trim())}`);
      if (!res.ok) {
        writeStoredLogoCache(key, null);
        return null;
      }
      const data = await res.json();
      const url = typeof data?.logoUrl === 'string' && data.logoUrl.trim() ? data.logoUrl.trim() : null;
      writeStoredLogoCache(key, url);
      return url;
    } catch {
      return null;
    } finally {
      inFlightRequests.delete(key);
    }
  })();

  inFlightRequests.set(key, promise);
  return promise;
}

function useResolvedClubLogo(clubName: string, size = 256) {
  const cleanClub = (clubName || '').trim();
  const isFreeAgent = !cleanClub || NON_CLUB_REGEX.test(cleanClub);

  const curatedUrl = useMemo(
    () => (isFreeAgent ? undefined : getClubLogoUrl(cleanClub, size)),
    [cleanClub, isFreeAgent, size]
  );
  const theme = useMemo(
    () => getClubVisualTheme(cleanClub || 'FC'),
    [cleanClub]
  );

  const [resolvedUrl, setResolvedUrl] = useState<string | null>(() => {
    if (curatedUrl) return curatedUrl;
    if (isFreeAgent) return null;
    const cached = readStoredLogoCache(cleanClub.toLowerCase());
    return cached ?? null;
  });
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);

    if (curatedUrl) {
      setResolvedUrl(curatedUrl);
      return;
    }
    if (isFreeAgent) {
      setResolvedUrl(null);
      return;
    }

    const cacheKey = cleanClub.toLowerCase();
    const cached = readStoredLogoCache(cacheKey);
    if (cached !== undefined) {
      setResolvedUrl(cached);
      return;
    }

    let cancelled = false;
    setResolvedUrl(null);
    fetchClubLogoFromApi(cleanClub).then((url) => {
      if (!cancelled) {
        setResolvedUrl(url);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [cleanClub, curatedUrl, isFreeAgent]);

  return {
    cleanClub,
    theme,
    resolvedUrl: imgFailed ? null : resolvedUrl,
    onError: () => setImgFailed(true),
  };
}

interface ClubCrestBadgeProps {
  clubName: string;
  sizeClass?: string;
}

export const ClubCrestBadge: React.FC<ClubCrestBadgeProps> = ({
  clubName,
  sizeClass = 'w-5 h-5',
}) => {
  const { cleanClub, theme, resolvedUrl, onError } = useResolvedClubLogo(clubName, 96);
  if (!cleanClub) return null;

  if (resolvedUrl) {
    return (
      <span className={`${sizeClass} inline-flex items-center justify-center rounded-md bg-white/95 p-0.5 border border-white/25 shadow-xs shrink-0`}>
        <img
          src={resolvedUrl}
          alt={cleanClub}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={onError}
          className="w-full h-full object-contain"
        />
      </span>
    );
  }

  return (
    <span className={`${sizeClass} relative inline-flex items-center justify-center shrink-0 select-none`}>
      <svg viewBox="0 0 36 40" className="w-full h-full" aria-hidden="true">
        <path
          d="M18 2 L33 7.5 V19 C33 28.5 26.2 35.4 18 38.5 C9.8 35.4 3 28.5 3 19 V7.5 L18 2 Z"
          fill={theme.primary}
          stroke={theme.secondary}
          strokeWidth="2"
        />
      </svg>
      <span
        style={{ color: theme.text }}
        className="absolute inset-0 flex items-center justify-center font-extrabold text-[8px] leading-none pb-0.5"
      >
        {theme.monogram}
      </span>
    </span>
  );
};

interface ClubNameWatermarkProps {
  clubName: string;
  variant?: 'banner' | 'card';
}

export const ClubNameWatermark: React.FC<ClubNameWatermarkProps> = ({
  clubName,
  variant = 'banner',
}) => {
  const { cleanClub, theme, resolvedUrl, onError } = useResolvedClubLogo(clubName, 256);

  if (!cleanClub) return null;

  const isBanner = variant === 'banner';

  if (resolvedUrl) {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden ${
          isBanner ? 'opacity-[0.22]' : 'opacity-[0.11] dark:opacity-[0.18]'
        }`}
      >
        <img
          src={resolvedUrl}
          alt=""
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={onError}
          className={
            isBanner
              ? 'h-40 w-40 sm:h-48 sm:w-48 object-contain drop-shadow-[0_4px_18px_rgba(0,0,0,0.45)]'
              : 'h-20 w-20 object-contain'
          }
        />
      </div>
    );
  }

  // Fallback translucent SVG shield crest so every club (or Free Agent) gets a clean background crest
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden ${
        isBanner ? 'opacity-[0.22]' : 'opacity-[0.11] dark:opacity-[0.18]'
      }`}
    >
      <div className={isBanner ? 'relative w-32 h-36 sm:w-36 sm:h-40' : 'relative w-16 h-18'}>
        <svg viewBox="0 0 36 40" className="w-full h-full">
          <path
            d="M18 2 L33 7.5 V19 C33 28.5 26.2 35.4 18 38.5 C9.8 35.4 3 28.5 3 19 V7.5 L18 2 Z"
            fill={theme.primary}
            stroke={theme.secondary}
            strokeWidth="1.6"
          />
          <path
            d="M18 3.5 L31.2 8.4 V19 C31.2 27.3 25.1 33.6 18 36.6 Z"
            fill={theme.secondary}
            fillOpacity="0.18"
          />
        </svg>
        <span
          style={{ color: theme.text }}
          className={`absolute inset-0 flex items-center justify-center font-extrabold tracking-tight leading-none pb-1 ${
            isBanner ? 'text-2xl sm:text-3xl' : 'text-lg'
          }`}
        >
          {theme.monogram}
        </span>
      </div>
    </div>
  );
};
