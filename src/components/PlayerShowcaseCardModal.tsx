import React, { useEffect, useState } from 'react';
import {
  Player,
  Language,
  getPlayerPlayingClubName
} from '../types/player';
import { SeasonComparisonMetrics } from '../utils/seasonStats';
import { POSITION_TRANSLATIONS } from '../translations/translations';
import { ClubCrestBadge, ClubNameWatermark } from './ClubNameWatermark';
import { X, Download, Crown, Flame, TrendingUp, Check } from 'lucide-react';

interface PlayerShowcaseCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  player: Player;
  metrics: SeasonComparisonMetrics;
  language: Language;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export const PlayerShowcaseCardModal: React.FC<PlayerShowcaseCardModalProps> = ({
  isOpen,
  onClose,
  player,
  metrics,
  language
}) => {
  const isHe = language === 'he';
  const [downloaded, setDownloaded] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const clubName = getPlayerPlayingClubName(player) || (isHe ? 'סוכנות BRIT SPORT' : 'Free Agent');
  const posLabel = POSITION_TRANSLATIONS[language][player.position] || player.position;
  const tierLabel =
    metrics.tier === 'ELITE'
      ? isHe
        ? 'רמת עילית'
        : 'ELITE TIER'
      : metrics.tier === 'ON_FIRE'
      ? isHe
        ? 'בכושר שיא'
        : 'ON FIRE'
      : metrics.tier === 'RISING'
      ? isHe
        ? 'בעלייה'
        : 'RISING'
      : isHe
      ? 'כרטיס פרו'
      : 'PRO CARD';

  const prevBarMax = Math.max(metrics.prev.ga, metrics.curr.ga, 1);
  const prevGaPct = Math.max(metrics.prev.ga > 0 ? 12 : 0, Math.round((metrics.prev.ga / prevBarMax) * 100));
  const currGaPct = Math.max(metrics.curr.ga > 0 ? 12 : 0, Math.round((metrics.curr.ga / prevBarMax) * 100));

  const handleDownloadPng = async () => {
    const W = 1200;
    const H = 760;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background obsidian + stadium spotlights
    ctx.fillStyle = '#070A12';
    ctx.fillRect(0, 0, W, H);

    const glowL = ctx.createRadialGradient(140, 120, 20, 140, 120, 420);
    glowL.addColorStop(0, 'rgba(212, 175, 55, 0.28)');
    glowL.addColorStop(1, 'rgba(7, 10, 18, 0)');
    ctx.fillStyle = glowL;
    ctx.fillRect(0, 0, W, H);

    const glowR = ctx.createRadialGradient(1060, 160, 20, 1060, 160, 420);
    glowR.addColorStop(0, 'rgba(16, 185, 129, 0.28)');
    glowR.addColorStop(1, 'rgba(7, 10, 18, 0)');
    ctx.fillStyle = glowR;
    ctx.fillRect(0, 0, W, H);

    // Main Card frame
    const cx = 80;
    const cy = 70;
    const cw = W - 160;
    const ch = H - 140;
    drawRoundedRect(ctx, cx, cy, cw, ch, 32);
    const cardGrad = ctx.createLinearGradient(cx, cy, cx + cw, cy + ch);
    cardGrad.addColorStop(0, '#121826');
    cardGrad.addColorStop(0.55, '#0B101B');
    cardGrad.addColorStop(1, '#0D1F1B');
    ctx.fillStyle = cardGrad;
    ctx.fill();

    const borderGrad = ctx.createLinearGradient(cx, cy, cx + cw, cy + ch);
    borderGrad.addColorStop(0, '#F5D061');
    borderGrad.addColorStop(0.5, '#D4AF37');
    borderGrad.addColorStop(1, '#10B981');
    ctx.lineWidth = 4;
    ctx.strokeStyle = borderGrad;
    ctx.stroke();

    // Top Badge
    drawRoundedRect(ctx, W / 2 - 140, cy - 20, 280, 40, 20);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#D4AF37';
    ctx.stroke();
    ctx.fillStyle = '#FDE68A';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${metrics.currentSeason} PRO CARD`, W / 2, cy);

    // Left Portrait Frame
    const px = cx + 48;
    const py = cy + 68;
    const pw = 320;
    const ph = 420;
    drawRoundedRect(ctx, px, py, pw, ph, 24);
    ctx.save();
    ctx.clip();
    const pBg = ctx.createLinearGradient(px, py, px, py + ph);
    pBg.addColorStop(0, '#1E293B');
    pBg.addColorStop(1, '#064E3B');
    ctx.fillStyle = pBg;
    ctx.fillRect(px, py, pw, ph);

    let drewPhoto = false;
    if (player.photoUrl) {
      try {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('load failed'));
          img.src = player.photoUrl;
        });
        const scale = Math.max(pw / img.width, ph / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh);
        drewPhoto = true;
      } catch {
        drewPhoto = false;
      }
    }
    if (!drewPhoto) {
      ctx.fillStyle = '#FDE68A';
      ctx.font = '900 112px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(player.name.slice(0, 2).toUpperCase(), px + pw / 2, py + ph / 2);
    }
    ctx.restore();

    drawRoundedRect(ctx, px, py, pw, ph, 24);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#D4AF37';
    ctx.stroke();

    // Jersey # + Tier chip
    drawRoundedRect(ctx, px + 18, py + 18, 92, 42, 10);
    ctx.fillStyle = 'rgba(7, 10, 18, 0.85)';
    ctx.fill();
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(player.jerseyNumber > 0 ? `#${player.jerseyNumber}` : tierLabel.slice(0, 5), px + 64, py + 39);

    // Right Side Info
    const rx = px + pw + 56;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FDE68A';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.fillText(player.name.toUpperCase().slice(0, 24), rx, cy + 108);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '600 21px system-ui, sans-serif';
    ctx.fillText(`${clubName}  •  ${player.nationality}`, rx, cy + 150);

    // Big KPI Row: Goals / Assists / G+A
    const kpiY = cy + 240;
    const drawKpi = (x: number, label: string, val: string, color: string) => {
      ctx.fillStyle = color;
      ctx.font = '900 72px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(val, x, kpiY);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.fillText(label, x, kpiY + 46);
    };
    drawKpi(rx, 'GOALS', String(metrics.curr.goals), '#34D399');
    drawKpi(rx + 180, 'ASSISTS', String(metrics.curr.assists), '#38BDF8');
    drawKpi(rx + 360, 'G+A TOTAL', String(metrics.curr.ga), '#FDE047');

    // Divider
    ctx.strokeStyle = 'rgba(148,163,184,0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(rx, kpiY + 78);
    ctx.lineTo(cx + cw - 48, kpiY + 78);
    ctx.stroke();

    // Season Battle Bars
    const drawSeasonBar = (y: number, label: string, statsText: string, pct: number, colorStart: string, colorEnd: string) => {
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '700 18px ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(label, rx, y);

      const bx = rx + 110;
      const bw = 380;
      const bh = 32;
      drawRoundedRect(ctx, bx, y - 16, bw, bh, 8);
      ctx.fillStyle = '#0F172A';
      ctx.fill();
      if (pct > 0) {
        drawRoundedRect(ctx, bx, y - 16, Math.max(24, (bw * pct) / 100), bh, 8);
        const g = ctx.createLinearGradient(bx, y, bx + bw, y);
        g.addColorStop(0, colorStart);
        g.addColorStop(1, colorEnd);
        ctx.fillStyle = g;
        ctx.fill();
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 16px ui-monospace, monospace';
      ctx.fillText(statsText, bx + 14, y);
    };

    drawSeasonBar(
      kpiY + 126,
      metrics.previousSeason,
      `${metrics.prev.goals}G  |  ${metrics.prev.assists}A  |  ${metrics.prev.ga} G+A`,
      prevGaPct,
      '#0284C7',
      '#22D3EE'
    );
    drawSeasonBar(
      kpiY + 178,
      metrics.currentSeason,
      `${metrics.curr.goals}G  |  ${metrics.curr.assists}A  |  ${metrics.curr.ga} G+A`,
      currGaPct,
      '#059669',
      '#FACC15'
    );

    // XP Target Bar
    if (metrics.curr.target > 0) {
      const ty = kpiY + 236;
      const segCount = 12;
      const segW = 36;
      const gap = 7;
      const filled = Math.round((Math.min(100, metrics.curr.targetPct) / 100) * segCount);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.fillText(`TARGET ${metrics.curr.ga}/${metrics.curr.target}`, rx, ty);
      for (let i = 0; i < segCount; i++) {
        ctx.fillStyle = i < filled ? '#10B981' : '#1E293B';
        ctx.fillRect(rx + 140 + i * (segW + gap), ty - 10, segW, 18);
      }
    }

    // Bottom meta strip
    ctx.fillStyle = '#64748B';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      `BRIT SPORT GROUP CRM  •  ${player.position}  •  ${player.age} y/o  •  ${player.dominantFoot} Foot`,
      cx + 48,
      cy + ch - 34
    );

    const safeName = player.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'player';
    const link = document.createElement('a');
    link.download = `${safeName}-${metrics.currentSeason.replace('/', '-')}-stats.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();

    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 2500);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center p-4 sm:p-6 bg-[#050810]/90 backdrop-blur-md overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={isHe ? `כרטיס תצוגה - ${player.name}` : `Showcase Card - ${player.name}`}
    >
      {/* Dramatic stadium spotlights */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-amber-500/20 blur-[120px]" />
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-emerald-500/20 blur-[120px]" />
      </div>

      {/* Centered Pro Card */}
      <div className="relative w-full max-w-3xl my-auto">
        {/* Top pill badge */}
        <div className="flex justify-center -mb-3.5 relative z-20">
          <span className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-slate-950 border border-amber-400/80 text-amber-200 text-[11px] font-black uppercase tracking-widest shadow-[0_0_20px_rgba(245,158,11,0.35)]">
            {metrics.tier === 'ELITE' ? (
              <Crown className="w-3.5 h-3.5 text-amber-300" />
            ) : metrics.tier === 'ON_FIRE' ? (
              <Flame className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <TrendingUp className="w-3.5 h-3.5 text-cyan-300" />
            )}
            <span>{metrics.currentSeason} · {tierLabel}</span>
          </span>
        </div>

        <div className="relative overflow-hidden rounded-3xl border-2 border-amber-400/75 bg-gradient-to-br from-[#121826] via-[#0B101B] to-[#0B1F1A] shadow-[0_24px_80px_rgba(0,0,0,0.7),0_0_40px_rgba(16,185,129,0.16)] p-6 sm:p-8 text-white">
          <div className="pointer-events-none select-none absolute inset-0 opacity-20">
            <ClubNameWatermark clubName={clubName} variant="banner" />
          </div>

          <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            {/* Portrait Frame */}
            <div className="md:col-span-5 flex justify-center">
              <div className="relative p-1 rounded-2xl bg-gradient-to-br from-amber-300 via-amber-500 to-emerald-400 shadow-[0_0_32px_rgba(245,158,11,0.28)]">
                <div className="relative w-52 h-64 sm:w-56 sm:h-72 rounded-[14px] overflow-hidden bg-slate-900">
                  {player.photoUrl ? (
                    <img
                      src={player.photoUrl}
                      alt={player.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-slate-800 to-emerald-950 flex items-center justify-center text-5xl font-black text-amber-200">
                      {player.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}

                  {player.jerseyNumber > 0 && (
                    <span className="absolute top-3 left-3 rtl:left-auto rtl:right-3 px-2.5 py-1 rounded-lg bg-slate-950/85 border border-amber-400/70 text-white font-mono-tabular font-black text-sm shadow-lg">
                      #{player.jerseyNumber}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Oversized Stats Block */}
            <div className="md:col-span-7 space-y-5">
              <div>
                <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-amber-200 leading-none">
                  {player.name}
                </h2>
                <div className="mt-2 flex items-center gap-2 text-xs sm:text-sm text-slate-300 flex-wrap">
                  <ClubCrestBadge clubName={clubName} sizeClass="w-5 h-5" />
                  <strong className="text-white">{clubName}</strong>
                  <span className="text-slate-500">·</span>
                  <span>{player.nationality}</span>
                </div>
              </div>

              {/* Oversized G / A / G+A */}
              <div className="grid grid-cols-3 gap-3 py-3 border-y border-slate-700/80 font-mono-tabular">
                <div>
                  <div className="text-4xl sm:text-5xl font-black text-emerald-400 leading-none">
                    {metrics.curr.goals}
                  </div>
                  <div className="text-[10px] sm:text-[11px] font-sans font-bold uppercase tracking-widest text-slate-400 mt-1.5">
                    {isHe ? 'שערים' : 'GOALS'}
                  </div>
                </div>
                <div>
                  <div className="text-4xl sm:text-5xl font-black text-sky-400 leading-none">
                    {metrics.curr.assists}
                  </div>
                  <div className="text-[10px] sm:text-[11px] font-sans font-bold uppercase tracking-widest text-slate-400 mt-1.5">
                    {isHe ? 'בישולים' : 'ASSISTS'}
                  </div>
                </div>
                <div>
                  <div className="text-4xl sm:text-5xl font-black text-amber-300 leading-none">
                    {metrics.curr.ga}
                  </div>
                  <div className="text-[10px] sm:text-[11px] font-sans font-bold uppercase tracking-widest text-amber-200/80 mt-1.5">
                    G+A
                  </div>
                </div>
              </div>

              {/* Season Battle Mini Bars */}
              <div className="space-y-2" dir="ltr">
                <div className="flex items-center gap-3">
                  <span className="w-16 text-xs font-mono-tabular font-bold text-cyan-400 shrink-0">
                    {metrics.previousSeason}
                  </span>
                  <div className="flex-1 h-7 rounded-lg bg-slate-950/90 border border-slate-800 overflow-hidden relative flex items-center">
                    <div
                      className="h-full bg-gradient-to-r from-sky-600 to-cyan-400 transition-all duration-500"
                      style={{ width: `${prevGaPct}%` }}
                    />
                    <span className="absolute left-2.5 text-[11px] font-mono-tabular font-bold text-white drop-shadow">
                      {metrics.prev.goals}G · {metrics.prev.assists}A · {metrics.prev.ga} G+A
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="w-16 text-xs font-mono-tabular font-bold text-amber-300 shrink-0">
                    {metrics.currentSeason}
                  </span>
                  <div className="flex-1 h-7 rounded-lg bg-slate-950/90 border border-slate-800 overflow-hidden relative flex items-center">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-amber-300 transition-all duration-500 shadow-[0_0_16px_rgba(16,185,129,0.45)]"
                      style={{ width: `${currGaPct}%` }}
                    />
                    <span className="absolute left-2.5 text-[11px] font-mono-tabular font-bold text-slate-950">
                      {metrics.curr.goals}G · {metrics.curr.assists}A · {metrics.curr.ga} G+A
                    </span>
                  </div>
                  {metrics.gaDeltaPct !== null && (
                    <span className={`px-2 py-1 rounded-lg border text-[11px] font-black font-mono-tabular shrink-0 ${
                      metrics.gaDelta >= 0
                        ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-300'
                        : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                    }`}>
                      {metrics.gaDeltaPct >= 0 ? '+' : ''}{metrics.gaDeltaPct}%
                    </span>
                  )}
                </div>
              </div>

              {/* XP Target Bar */}
              {metrics.curr.target > 0 && (
                <div className="p-2.5 rounded-xl bg-slate-950/75 border border-slate-800 flex items-center gap-3">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-300 whitespace-nowrap">
                    {isHe ? 'יעד' : 'TARGET'} XP
                  </span>
                  <div className="flex-1 grid grid-cols-10 gap-1 h-2.5" dir="ltr">
                    {Array.from({ length: 10 }).map((_, idx) => {
                      const active = idx < Math.round((Math.min(100, metrics.curr.targetPct) / 100) * 10);
                      return (
                        <div
                          key={idx}
                          className={`rounded-[2px] -skew-x-12 ${
                            active
                              ? 'bg-gradient-to-r from-emerald-400 to-teal-300 shadow-[0_0_8px_rgba(52,211,153,0.65)]'
                              : 'bg-slate-800'
                          }`}
                        />
                      );
                    })}
                  </div>
                  <span className="text-xs font-mono-tabular font-black text-emerald-300 whitespace-nowrap">
                    {metrics.curr.ga}/{metrics.curr.target}
                  </span>
                </div>
              )}

              <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>{posLabel}</span>
                <span>·</span>
                <span>{player.age} {isHe ? 'שנים' : 'y/o'}</span>
                <span>·</span>
                <span>{player.dominantFoot}</span>
                <span>·</span>
                <span className="text-amber-300/90 font-semibold">BRIT SPORT GROUP</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="mt-5 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 text-xs sm:text-sm font-black shadow-[0_0_24px_rgba(245,158,11,0.3)] transition-all"
          >
            {downloaded ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
            <span>
              {downloaded
                ? isHe
                  ? 'הורד בהצלחה!'
                  : 'Downloaded PNG!'
                : isHe
                ? 'הורד כרטיס (PNG)'
                : 'Download PNG'}
            </span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs sm:text-sm font-bold transition-colors"
          >
            <X className="w-4 h-4" />
            <span>{isHe ? 'סגור' : 'Close'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
