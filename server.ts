import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { lookupNextMatch, isGeminiQuotaLimited } from './lib/nextMatchLookup.ts';
import type { NextMatchRequestItem } from './lib/nextMatchLookup.ts';
import { fetchYouthMatchesFromJuniorLeague } from './lib/juniorLeagueMatches.ts';
import type { YouthMatchRequestPlayer } from './lib/juniorLeagueMatches.ts';
import { resolveClubLogoForName } from './lib/clubLogoLookup.ts';
import { searchFMInsidePlayers } from './lib/fmInsideSearch.ts';
import { searchMaleIsraeliProspects } from './lib/maleScoutingSearch.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, geminiSearchEnabled: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.get('/api/club-logo', async (req, res) => {
    try {
      const name = typeof req.query?.name === 'string' ? req.query.name.slice(0, 128) : '';
      if (!name.trim()) {
        res.status(200).json({ logoUrl: null });
        return;
      }
      const logoUrl = await resolveClubLogoForName(name);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.status(200).json({ logoUrl });
    } catch (err) {
      console.error('Error in GET /api/club-logo:', err);
      res.status(200).json({ logoUrl: null });
    }
  });

  app.post('/api/next-match', async (req, res) => {
    try {
      const body = req.body || {};
      const rawPlayers = Array.isArray(body.players) ? body.players : [];
      const forceRefresh = Boolean(body.forceRefresh);

      if (rawPlayers.length === 0) {
        res.status(200).json({ results: [], geminiSearchEnabled: Boolean(process.env.GEMINI_API_KEY) });
        return;
      }

      // Sports-site lookup (Sofascore / 365Scores / FotMob / web search) is restricted to Women's Football only;
      // Male Youth U14-U19 fixtures are served via /api/youth-matches (JuniorLeague).
      const items: NextMatchRequestItem[] = rawPlayers.slice(0, 24).map((p: any) => ({
        key: String(p?.key || '').slice(0, 140),
        playerId: String(p?.playerId || '').slice(0, 128),
        rosterType: p?.rosterType === 'male' ? 'male' : 'female',
        playerName: String(p?.playerName || '').slice(0, 128),
        clubName: String(p?.clubName || '').slice(0, 128),
        league: typeof p?.league === 'string' ? p.league.slice(0, 128) : undefined,
        youthCategory: typeof p?.youthCategory === 'string' ? p.youthCategory.slice(0, 16) : undefined,
        nationality: typeof p?.nationality === 'string' ? p.nationality.slice(0, 64) : undefined,
      })).filter((item: NextMatchRequestItem) => Boolean(item.key && item.playerId && item.rosterType === 'female'));

      const withItemTimeout = async (item: NextMatchRequestItem) => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          return await Promise.race([
            lookupNextMatch(item, forceRefresh),
            new Promise<never>((_, reject) => {
              timer = setTimeout(() => reject(new Error('Lookup timeout')), 16000);
            }),
          ]);
        } catch {
          return {
            key: item.key,
            playerId: item.playerId,
            rosterType: item.rosterType,
            status: 'not_found' as const,
            lookupLinks: [],
            fetchedAt: new Date().toISOString(),
            errorMessage: 'Lookup timed out.',
          };
        } finally {
          if (timer) clearTimeout(timer);
        }
      };

      const results = await Promise.all(
        items.map((item) => withItemTimeout(item))
      );

      res.status(200).json({
        results,
        geminiSearchEnabled: Boolean(process.env.GEMINI_API_KEY),
        geminiQuotaLimited: isGeminiQuotaLimited(),
        fetchedAt: new Date().toISOString(),
      });
    } catch (err: any) {
      console.error('Error in POST /api/next-match:', err);
      res.status(500).json({ error: 'Failed to fetch next match schedules from sports websites.' });
    }
  });

  app.post('/api/youth-matches', async (req, res) => {
    try {
      const body = req.body || {};
      const rawPlayers = Array.isArray(body.players) ? body.players : [];
      const forceRefresh = Boolean(body.forceRefresh);
      const daysAhead = typeof body.daysAhead === 'number' ? body.daysAhead : 7;

      const players: YouthMatchRequestPlayer[] = rawPlayers.slice(0, 120).map((p: any) => ({
        id: String(p?.id || '').slice(0, 128),
        name: String(p?.name || '').slice(0, 128),
        photoUrl: typeof p?.photoUrl === 'string' ? p.photoUrl.slice(0, 512) : undefined,
        clubName: String(p?.clubName || '').slice(0, 128),
        league: typeof p?.league === 'string' ? p.league.slice(0, 128) : undefined,
        position: typeof p?.position === 'string' ? p.position.slice(0, 64) : undefined,
        age: typeof p?.age === 'number' ? p.age : undefined,
        youthCategory: typeof p?.youthCategory === 'string' ? (p.youthCategory.slice(0, 16) as any) : undefined,
      })).filter((p: YouthMatchRequestPlayer) => Boolean(p.id && p.name));

      let youthTimer: ReturnType<typeof setTimeout> | undefined;
      let result;
      try {
        result = await Promise.race([
          fetchYouthMatchesFromJuniorLeague(players, {
            daysAhead,
            forceRefresh,
          }),
          new Promise<never>((_, reject) => {
            youthTimer = setTimeout(() => reject(new Error('Youth matches timeout')), 22000);
          }),
        ]);
      } finally {
        if (youthTimer) clearTimeout(youthTimer);
      }

      res.status(200).json(result);
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('timeout')) {
        console.warn('POST /api/youth-matches timed out; advising client retry.');
        res.status(503).json({ error: 'JuniorLeague lookup timed out; please retry.' });
        return;
      }
      console.error('Error in POST /api/youth-matches:', err);
      res.status(500).json({ error: 'Failed to load youth matches from JuniorLeague.' });
    }
  });

  app.post('/api/fminside-search', async (req, res) => {
    try {
      const body = req.body || {};
      const result = await searchFMInsidePlayers({
        position: typeof body.position === 'string' ? body.position : 'CM',
        minOvr: Number(body.minOvr) || 55,
        maxOvr: Number(body.maxOvr) || 75,
        minPot: body.minPot ? Number(body.minPot) : undefined,
        minAge: body.minAge ? Number(body.minAge) : undefined,
        maxAge: body.maxAge ? Number(body.maxAge) : undefined,
        nationality: typeof body.nationality === 'string' ? body.nationality : undefined,
        euOnly: Boolean(body.euOnly),
        region: typeof body.region === 'string' ? body.region : 'ALL',
        leagueKeyword: typeof body.leagueKeyword === 'string' ? body.leagueKeyword : undefined,
        limit: body.limit ? Number(body.limit) : 20,
        page: body.page ? Number(body.page) : 1,
        excludeNames: Array.isArray(body.excludeNames)
          ? body.excludeNames.filter((n: unknown) => typeof n === 'string').slice(0, 120)
          : [],
        forceRefresh: Boolean(body.forceRefresh),
      });
      res.status(200).json(result);
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('Error in POST /api/fminside-search:', msg.slice(0, 220));
      res.status(500).json({ error: 'Failed to search FMInside for matching players.' });
    }
  });

  app.post('/api/male-scouting-search', async (req, res) => {
    try {
      const body = req.body || {};
      const result = await searchMaleIsraeliProspects({
        birthYearFrom: Number(body.birthYearFrom) || 2006,
        birthYearTo: Number(body.birthYearTo) || 2009,
        tier: typeof body.tier === 'string' ? (body.tier as any) : 'ALL',
        position: typeof body.position === 'string' ? (body.position as any) : 'ALL',
        regionOrClubs: typeof body.regionOrClubs === 'string' ? body.regionOrClubs : undefined,
        timeframe: typeof body.timeframe === 'string' ? (body.timeframe as any) : '6m',
        forceRefresh: Boolean(body.forceRefresh),
      });
      res.status(200).json(result);
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('Error in POST /api/male-scouting-search:', msg.slice(0, 220));
      res.status(500).json({ error: 'Failed to search Israeli male scouting sources.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
