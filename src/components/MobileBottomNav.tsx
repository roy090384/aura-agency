import React, { useEffect } from 'react';
import {
  LayoutDashboard,
  Users,
  BellRing,
  Crosshair,
  MoreHorizontal,
  CalendarDays,
  MessageSquare,
  Briefcase,
  Activity,
  UsersRound,
  Calculator,
  Percent,
  Settings,
  X,
  LogOut,
  LogIn
} from 'lucide-react';
import { Language, NavigationTab, WorkspacePermissions } from '../types/player';
import { TRANSLATIONS } from '../translations/translations';

interface MobileBottomNavProps {
  activeTab: NavigationTab;
  onSelectTab: (tab: NavigationTab) => void;
  isMoreOpen: boolean;
  onMoreOpenChange: (open: boolean) => void;
  lastScoutingTab: 'female-scouting' | 'male-scouting';
  alertsCount: number;
  youthMatchesCount?: number;
  prospectCount?: number;
  dealsCount?: number;
  trackedCount?: number;
  femaleScoutingCount?: number;
  maleScoutingCount?: number;
  language: Language;
  permissions: WorkspacePermissions;
  currentUser?: any;
  onLogin?: () => void;
  onLogout?: () => void;
}

interface MobileDockItem {
  key: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  active: boolean;
  badgeCount?: number;
  hasDot?: boolean;
  onClick: () => void;
}

interface SheetMenuItem {
  id: NavigationTab;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  count?: number;
  visible: boolean;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onSelectTab,
  isMoreOpen,
  onMoreOpenChange,
  lastScoutingTab,
  alertsCount,
  youthMatchesCount = 0,
  prospectCount = 0,
  dealsCount = 0,
  trackedCount = 0,
  femaleScoutingCount = 0,
  maleScoutingCount = 0,
  language,
  permissions,
  currentUser,
  onLogin,
  onLogout
}) => {
  const t = TRANSLATIONS[language];
  const isHe = language === 'he';

  useEffect(() => {
    if (!isMoreOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onMoreOpenChange(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isMoreOpen, onMoreOpenChange]);

  const handleNavigate = (tab: NavigationTab) => {
    onSelectTab(tab);
    onMoreOpenChange(false);
  };

  const isHomeActive = activeTab === 'dashboard' && !isMoreOpen;
  const isPlayersActive =
    (activeTab === 'roster' || activeTab === 'male-roster') && !isMoreOpen;
  const isAlertsActive = activeTab === 'alerts' && !isMoreOpen;
  const isScoutingActive =
    (activeTab === 'female-scouting' || activeTab === 'male-scouting') && !isMoreOpen;
  const isSecondaryTab =
    activeTab === 'youth-matches' ||
    activeTab === 'in-talk' ||
    activeTab === 'deals' ||
    activeTab === 'tracker' ||
    activeTab === 'compensation' ||
    activeTab === 'tax-calculator' ||
    activeTab === 'agent-settings';
  const isMoreActive = isMoreOpen || isSecondaryTab;

  const dockItems: MobileDockItem[] = [
    {
      key: 'home',
      label: isHe ? 'בית' : 'Home',
      icon: LayoutDashboard,
      active: isHomeActive,
      onClick: () => handleNavigate('dashboard')
    },
    ...(permissions.canViewPlayers
      ? [
          {
            key: 'players',
            label: isHe ? 'שחקנים' : 'Players',
            icon: Users,
            active: isPlayersActive,
            onClick: () => handleNavigate('roster')
          },
          {
            key: 'alerts',
            label: isHe ? 'התראות' : 'Alerts',
            icon: BellRing,
            active: isAlertsActive,
            hasDot: alertsCount > 0,
            badgeCount: alertsCount > 0 ? alertsCount : undefined,
            onClick: () => handleNavigate('alerts')
          }
        ]
      : []),
    ...(permissions.canAccessScouting
      ? [
          {
            key: 'scouting',
            label: isHe ? 'סקאוטינג' : 'Scouting',
            icon: Crosshair,
            active: isScoutingActive,
            onClick: () => handleNavigate(lastScoutingTab)
          }
        ]
      : []),
    {
      key: 'more',
      label: isHe ? 'עוד' : 'More',
      icon: MoreHorizontal,
      active: isMoreActive,
      onClick: () => onMoreOpenChange(!isMoreOpen)
    }
  ];

  // Only items not directly shown on the bottom dock (plus both Scouting views for easy switching)
  const workspaceItems: SheetMenuItem[] = (
    [
      {
        id: 'youth-matches',
        label: t.youthMatches,
        icon: CalendarDays,
        count: youthMatchesCount > 0 ? youthMatchesCount : undefined,
        visible: permissions.canViewPlayers
      },
      {
        id: 'in-talk',
        label: t.inTalkWith,
        icon: MessageSquare,
        count: prospectCount > 0 ? prospectCount : undefined,
        visible: permissions.canAccessScouting
      },
      {
        id: 'deals',
        label: t.dealsTab,
        icon: Briefcase,
        count: dealsCount > 0 ? dealsCount : undefined,
        visible: permissions.canAccessScouting
      },
      {
        id: 'tracker',
        label: t.playerTracker,
        icon: Activity,
        count: trackedCount > 0 ? trackedCount : undefined,
        visible: permissions.canViewPlayers || permissions.canEditTracker
      }
    ] as SheetMenuItem[]
  ).filter(item => item.visible);

  const scoutingItems: SheetMenuItem[] = (
    [
      {
        id: 'female-scouting',
        label: t.femaleScouting,
        icon: Crosshair,
        count: femaleScoutingCount > 0 ? femaleScoutingCount : undefined,
        visible: permissions.canAccessScouting
      },
      {
        id: 'male-scouting',
        label: t.maleScouting,
        icon: UsersRound,
        count: maleScoutingCount > 0 ? maleScoutingCount : undefined,
        visible: permissions.canAccessScouting
      }
    ] as SheetMenuItem[]
  ).filter(item => item.visible);

  const toolsItems: SheetMenuItem[] = (
    [
      {
        id: 'compensation',
        label: t.trainingCompensation,
        icon: Calculator,
        visible: permissions.canViewPlayers
      },
      {
        id: 'tax-calculator',
        label: t.taxCalculator,
        icon: Percent,
        visible: true
      },
      {
        id: 'agent-settings',
        label: t.agentSettings,
        icon: Settings,
        visible: true
      }
    ] as SheetMenuItem[]
  ).filter(item => item.visible);

  const renderSection = (title: string, items: SheetMenuItem[]) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-2">
        <div className="px-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          {title}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {items.map(item => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`flex items-center gap-2.5 min-h-[52px] px-3 py-2.5 rounded-2xl border text-left rtl:text-right transition-all active:scale-[0.98] ${
                  isActive
                    ? 'bg-gold-500/15 dark:bg-gold-400/18 border-gold-400/50 dark:border-gold-400/40 text-gold-900 dark:text-gold-200'
                    : 'bg-slate-100/80 dark:bg-white/[0.04] border-slate-200/70 dark:border-white/[0.07] text-slate-800 dark:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-white/[0.08]'
                }`}
              >
                <span
                  className={`flex items-center justify-center w-8 h-8 rounded-xl shrink-0 ${
                    isActive
                      ? 'bg-gold-500/20 dark:bg-gold-400/25 text-gold-700 dark:text-gold-300'
                      : 'bg-white/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Icon className="w-4 h-4" strokeWidth={isActive ? 2.3 : 1.9} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold leading-tight truncate">
                    {item.label}
                  </div>
                  {item.count !== undefined && (
                    <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 mt-0.5">
                      {item.count}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Android Material 3 "More" Bottom Sheet (shows only items missing from the dock) */}
      {isMoreOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={isHe ? 'תפריט נוסף' : 'More navigation options'}
        >
          {/* Backdrop */}
          <div
            onClick={() => onMoreOpenChange(false)}
            className="absolute inset-0 bg-slate-950/55 backdrop-blur-xs animate-in fade-in duration-150"
          />

          {/* Frosted Sheet */}
          <div className="relative w-full max-h-[82vh] overflow-y-auto rounded-t-[28px] bg-white/92 dark:bg-slate-900/90 backdrop-blur-2xl border-t border-slate-200/80 dark:border-white/12 shadow-[0_-12px_40px_rgba(15,23,42,0.22)] dark:shadow-[0_-14px_44px_rgba(0,0,0,0.65)] px-4 pt-2.5 pb-[max(1rem,env(safe-area-inset-bottom))] animate-in slide-in-from-bottom-6 duration-200">
            {/* Drag Handle */}
            <div className="w-9 h-1 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mb-3" />

            {/* Sheet Header */}
            <div className="flex items-center justify-between mb-4 px-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                {isHe ? 'כלים וקטגוריות נוספות' : 'More'}
              </h3>
              <button
                type="button"
                onClick={() => onMoreOpenChange(false)}
                aria-label={isHe ? 'סגור' : 'Close'}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 active:scale-95 transition-transform"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              {renderSection(isHe ? 'סביבת עבודה' : 'Workspace', workspaceItems)}
              {renderSection(isHe ? 'סקאוטינג' : 'Scouting', scoutingItems)}
              {renderSection(isHe ? 'כלים וניהול' : 'Tools & Admin', toolsItems)}

              {/* Account Action */}
              {(currentUser || onLogin) && (
                <div className="pt-3 border-t border-slate-200/80 dark:border-white/10">
                  {currentUser ? (
                    <div className="flex items-center justify-between gap-3 px-1">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {currentUser.displayName || currentUser.email?.split('@')[0]}
                        </div>
                        {currentUser.email && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {currentUser.email}
                          </div>
                        )}
                      </div>
                      {onLogout && (
                        <button
                          type="button"
                          onClick={() => {
                            onMoreOpenChange(false);
                            onLogout();
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200/70 dark:border-rose-900/60 shrink-0 active:scale-95 transition-transform"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>{t.signOut}</span>
                        </button>
                      )}
                    </div>
                  ) : onLogin ? (
                    <button
                      type="button"
                      onClick={() => {
                        onMoreOpenChange(false);
                        onLogin();
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl text-xs font-bold bg-slate-900 dark:bg-gold-500 text-white dark:text-slate-950 active:scale-[0.98] transition-transform"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>{t.signInGoogle}</span>
                    </button>
                  ) : null}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Floating Frosted Bottom Navigation Dock */}
      <div
        className={`fixed inset-x-0 bottom-0 z-30 lg:hidden pointer-events-none transition-all duration-200 ${
          isMoreOpen ? 'opacity-0 translate-y-4' : 'opacity-100 translate-y-0'
        }`}
      >
        {/* Subtle non-blocking bottom scrim so blurred content stays legible */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#F7F8FA]/80 via-[#F7F8FA]/25 to-transparent dark:from-slate-950/85 dark:via-slate-950/30 dark:to-transparent"
        />

        <div className="relative px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-1">
          <nav
            aria-label={isHe ? 'ניווט מהיר בנייד' : 'Mobile primary navigation'}
            className="pointer-events-auto mx-auto max-w-md rounded-full bg-white/70 dark:bg-slate-900/65 backdrop-blur-xl border border-slate-900/10 dark:border-white/12 shadow-[0_10px_30px_rgba(15,23,42,0.12)] dark:shadow-[0_14px_38px_rgba(0,0,0,0.55)] px-1.5 py-1.5"
          >
            <div
              className="grid items-center gap-0.5"
              style={{ gridTemplateColumns: `repeat(${dockItems.length}, minmax(0, 1fr))` }}
            >
              {dockItems.map(item => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={item.onClick}
                    aria-current={item.active ? 'page' : undefined}
                    aria-expanded={item.key === 'more' ? isMoreOpen : undefined}
                    aria-label={
                      item.badgeCount
                        ? `${item.label} (${item.badgeCount})`
                        : item.label
                    }
                    className="group relative flex flex-col items-center justify-center min-h-[48px] py-1 px-0.5 rounded-full select-none outline-none focus-visible:ring-2 focus-visible:ring-gold-500/60 active:scale-95 transition-transform duration-150"
                  >
                    {/* Material 3 tonal pill strictly behind the icon */}
                    <span
                      className={`relative flex items-center justify-center w-12 h-7 rounded-full transition-colors duration-200 ${
                        item.active
                          ? 'bg-gold-500/22 dark:bg-gold-400/22 text-gold-700 dark:text-gold-300'
                          : 'text-slate-600 dark:text-slate-300 group-hover:bg-slate-900/5 dark:group-hover:bg-white/8'
                      }`}
                    >
                      <Icon
                        className="w-[18px] h-[18px] transition-transform duration-200"
                        strokeWidth={item.active ? 2.4 : 1.9}
                      />
                      {item.hasDot && (
                        <span
                          aria-hidden="true"
                          className="absolute top-1 right-2.5 rtl:right-auto rtl:left-2.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white/85 dark:ring-slate-900/85"
                        />
                      )}
                    </span>

                    <span
                      className={`mt-0.5 text-[10px] leading-tight tracking-tight whitespace-nowrap transition-colors duration-200 ${
                        item.active
                          ? 'font-bold text-gold-800 dark:text-gold-300'
                          : 'font-medium text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>
        </div>
      </div>
    </>
  );
};
