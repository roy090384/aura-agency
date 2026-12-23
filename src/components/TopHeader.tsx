import React, { useState, useRef, useEffect } from 'react';
import {
  UserPlus,
  Plus,
  LayoutDashboard,
  Users,
  MessageSquare,
  Activity,
  Cloud,
  Calculator,
  BellRing,
  Settings,
  CalendarDays,
  Briefcase,
  Percent,
  Crosshair,
  UsersRound,
  ChevronRight,
  ChevronDown
} from 'lucide-react';
import { Language, NavigationTab, WorkspacePermissions } from '../types/player';
import { TRANSLATIONS } from '../translations/translations';

interface TopHeaderProps {
  activeTab: NavigationTab;
  onOpenMobileSidebar?: () => void;
  onOpenAddPlayer: () => void;
  onOpenAddMalePlayer: () => void;
  onOpenAddProspect: () => void;
  onOpenAddDeal?: () => void;
  onOpenAddTrackedPlayer: () => void;
  playerCount: number;
  malePlayerCount: number;
  prospectCount: number;
  dealsCount?: number;
  criticalAlertsCount: number;
  trackedCount: number;
  language: Language;
  onOpenSettings?: () => void;
  currentUser?: any;
  onLogin?: () => void;
  onLogout?: () => void;
  isCloudSyncing?: boolean;
  permissions?: WorkspacePermissions;
}

const FULL_PERMISSIONS: WorkspacePermissions = {
  canViewPlayers: true,
  canCreatePlayers: true,
  canEditPlayers: true,
  canDeletePlayers: true,
  canAccessScouting: true,
  canEditTracker: true,
  isOwner: true
};

export const TopHeader: React.FC<TopHeaderProps> = ({
  activeTab,
  onOpenAddPlayer,
  onOpenAddMalePlayer,
  onOpenAddProspect,
  onOpenAddDeal,
  onOpenAddTrackedPlayer,
  language,
  onOpenSettings,
  currentUser,
  onLogin,
  isCloudSyncing = false,
  permissions
}) => {
  const t = TRANSLATIONS[language];
  const isHe = language === 'he';
  const perms = permissions || FULL_PERMISSIONS;

  const [showNewMenu, setShowNewMenu] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  const newMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (newMenuRef.current && !newMenuRef.current.contains(event.target as Node)) {
        setShowNewMenu(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowNewMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const getSectionTitle = () => {
    switch (activeTab) {
      case 'dashboard':
        return t.dashboard;
      case 'roster':
      case 'male-roster':
        return t.unifiedRoster;
      case 'youth-matches':
        return t.youthMatches;
      case 'in-talk':
        return t.inTalkWith;
      case 'deals':
        return t.dealsTab;
      case 'female-scouting':
        return t.femaleScouting;
      case 'male-scouting':
        return t.maleScouting;
      case 'alerts':
        return t.alertsHub;
      case 'tracker':
        return t.playerTracker;
      case 'compensation':
        return t.trainingCompensation;
      case 'tax-calculator':
        return t.taxCalculator;
      case 'agent-settings':
        return t.agentSettings;
      default:
        return 'Overview';
    }
  };

  const getSectionIcon = () => {
    switch (activeTab) {
      case 'dashboard':
        return LayoutDashboard;
      case 'roster':
      case 'male-roster':
        return Users;
      case 'youth-matches':
        return CalendarDays;
      case 'in-talk':
        return MessageSquare;
      case 'deals':
        return Briefcase;
      case 'female-scouting':
        return Crosshair;
      case 'male-scouting':
        return UsersRound;
      case 'alerts':
        return BellRing;
      case 'tracker':
        return Activity;
      case 'compensation':
        return Calculator;
      case 'tax-calculator':
        return Percent;
      case 'agent-settings':
        return Settings;
      default:
        return LayoutDashboard;
    }
  };

  const Icon = getSectionIcon();

  const createOptions = [
    {
      key: 'female' as const,
      label: t.addPlayer,
      icon: UserPlus,
      accentClass: 'text-gold-600 dark:text-gold-400',
      visible: perms.canCreatePlayers,
      onClick: onOpenAddPlayer
    },
    {
      key: 'male' as const,
      label: t.addMalePlayer,
      icon: UserPlus,
      accentClass: 'text-blue-600 dark:text-blue-400',
      visible: perms.canCreatePlayers,
      onClick: onOpenAddMalePlayer
    },
    {
      key: 'prospect' as const,
      label: t.addTalkProspect,
      icon: MessageSquare,
      accentClass: 'text-violet-600 dark:text-violet-400',
      visible: perms.canAccessScouting,
      onClick: onOpenAddProspect
    },
    {
      key: 'deal' as const,
      label: t.addDeal,
      icon: Briefcase,
      accentClass: 'text-gold-600 dark:text-gold-400',
      visible: perms.canAccessScouting && Boolean(onOpenAddDeal),
      onClick: onOpenAddDeal || onOpenAddProspect
    },
    {
      key: 'tracker' as const,
      label: t.trackPlayerBtn,
      icon: Activity,
      accentClass: 'text-emerald-600 dark:text-emerald-400',
      visible: perms.canEditTracker,
      onClick: onOpenAddTrackedPlayer
    }
  ].filter(option => option.visible);

  const preferredCreateKey =
    activeTab === 'tracker'
      ? 'tracker'
      : activeTab === 'deals'
      ? 'deal'
      : activeTab === 'in-talk'
      ? 'prospect'
      : activeTab === 'male-roster' || activeTab === 'youth-matches'
      ? 'male'
      : 'female';

  const primaryCreateOption =
    createOptions.find(opt => opt.key === preferredCreateKey) || createOptions[0] || null;

  return (
    <header
      className={`sticky top-0 z-30 w-full transition-all duration-200 ${
        isScrolled
          ? 'bg-white/75 dark:bg-slate-950/70 backdrop-blur-xl border-b border-slate-200/70 dark:border-white/10'
          : 'bg-transparent border-b border-transparent lg:bg-white/90 lg:dark:bg-slate-900/90 lg:backdrop-blur-md lg:border-slate-200/80 lg:dark:border-slate-800'
      }`}
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-[env(safe-area-inset-top)]">
        <div className="flex items-center justify-between h-13 sm:h-16 gap-3">
          {/* Left: Mobile Brand Mark & CRM Breadcrumb */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="lg:hidden rounded-lg dark:bg-[#FAF8F3] dark:px-1.5 dark:py-1 shrink-0">
              <img
                src="/assets/aistudio/Brit_gold_c815fbe0.png"
                alt={t.brandName}
                referrerPolicy="no-referrer"
                className="h-6 sm:h-7 w-auto object-contain"
              />
            </div>

            <nav aria-label="Breadcrumb" className="flex items-center gap-2 min-w-0">
              <span className="hidden md:inline text-xs font-semibold text-slate-400 dark:text-slate-500 tracking-tight whitespace-nowrap">
                BRIT CRM
              </span>
              <ChevronRight className="hidden md:inline w-3.5 h-3.5 text-slate-300 dark:text-slate-600 shrink-0 rtl:rotate-180" />
              <div className="flex items-center gap-2 min-w-0">
                <span className="hidden sm:flex p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-gold-600 dark:text-gold-400 shrink-0">
                  <Icon className="w-3.5 h-3.5" />
                </span>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight truncate">
                  {getSectionTitle()}
                </h2>
              </div>
            </nav>
          </div>

          {/* Right: Unified + New Split Action + Interactive Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Unified + New Quick-Create Split Dropdown */}
            {primaryCreateOption && (
              <div className="relative" ref={newMenuRef}>
                <div className="inline-flex items-stretch rounded-lg shadow-2xs overflow-hidden bg-slate-900 dark:bg-gold-600 text-white">
                  <button
                    type="button"
                    onClick={primaryCreateOption.onClick}
                    className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-bold hover:bg-slate-800 dark:hover:bg-gold-500 transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden sm:inline">{primaryCreateOption.label}</span>
                    <span className="sm:hidden">{isHe ? 'חדש' : 'New'}</span>
                  </button>
                  {createOptions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setShowNewMenu(prev => !prev)}
                      aria-haspopup="menu"
                      aria-expanded={showNewMenu}
                      aria-label={isHe ? 'אפשרויות יצירה נוספות' : 'More create actions'}
                      className="px-1.5 border-l rtl:border-l-0 rtl:border-r border-white/15 hover:bg-slate-800 dark:hover:bg-gold-500 transition-colors flex items-center justify-center"
                    >
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showNewMenu ? 'rotate-180' : ''}`} />
                    </button>
                  )}
                </div>

                {showNewMenu && createOptions.length > 1 && (
                  <div
                    role="menu"
                    className="absolute right-0 rtl:right-auto rtl:left-0 mt-1.5 w-52 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl py-1.5 z-50"
                  >
                    <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {isHe ? 'הוספה מהירה' : 'Quick Create'}
                    </div>
                    {createOptions.map(option => {
                      const OptionIcon = option.icon;
                      const isPrimary = option.key === primaryCreateOption.key;
                      return (
                        <button
                          key={option.key}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setShowNewMenu(false);
                            option.onClick();
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-semibold transition-colors text-left rtl:text-right ${
                            isPrimary
                              ? 'bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <OptionIcon className={`w-3.5 h-3.5 shrink-0 ${option.accentClass}`} />
                            <span className="truncate">{option.label}</span>
                          </span>
                          {isPrimary && (
                            <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 shrink-0">
                              {isHe ? 'נוכחי' : 'Current'}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Cloud Sync Status / Google Sign-In */}
            {currentUser ? (
              <div
                className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/70 text-xs text-slate-700 dark:text-slate-200 font-semibold"
                title={`Cloud Synced as ${currentUser.email}`}
              >
                <span className="relative flex h-2 w-2 shrink-0">
                  {isCloudSyncing && (
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  )}
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                <span className="truncate max-w-[110px]">
                  {currentUser.displayName || currentUser.email?.split('@')[0]}
                </span>
              </div>
            ) : onLogin ? (
              <button
                type="button"
                onClick={onLogin}
                className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                title="Connect your Google Account to sync data across all devices"
              >
                <Cloud className="w-3.5 h-3.5 text-slate-400" />
                <span>{t.signInGoogle}</span>
              </button>
            ) : null}

            {/* Site Settings Shortcut */}
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                aria-label={t.agentSettings}
                title={t.agentSettings}
                className={`p-2 rounded-full lg:rounded-lg border transition-colors ${
                  activeTab === 'agent-settings'
                    ? 'border-gold-400/60 bg-gold-500/15 text-gold-700 dark:text-gold-300 backdrop-blur-md lg:backdrop-blur-none'
                    : 'border-slate-200/80 dark:border-white/12 bg-white/70 dark:bg-slate-900/60 lg:bg-white lg:dark:bg-slate-800/80 backdrop-blur-md lg:backdrop-blur-none text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                <Settings className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
