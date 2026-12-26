import React, { useState, useEffect, useMemo } from 'react';
import {
  Player,
  ConversationLog,
  Language,
  MAX_PLAYER_TALK_LOGS,
  getPlayerPlayingClubName
} from '../types/player';
import {
  STATUS_TRANSLATIONS,
  MALE_STATUS_TRANSLATIONS
} from '../translations/translations';
import { formatDatePretty } from '../utils/contractAlerts';
import {
  X,
  MessageSquare,
  Plus,
  Phone,
  Video,
  Users,
  Trash2,
  ArrowRight,
  Check,
  RotateCcw,
  CalendarClock
} from 'lucide-react';

interface PlayerTalkLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  player: Player | null;
  rosterType: 'female' | 'male';
  onAddLog: (playerId: string, rosterType: 'female' | 'male', log: ConversationLog) => void;
  onDeleteLog?: (playerId: string, rosterType: 'female' | 'male', logId: string) => void;
  onToggleActionDone?: (playerId: string, rosterType: 'female' | 'male', logId: string, done: boolean) => void;
  defaultAuthor?: string;
  canEditPlayers?: boolean;
  language: Language;
}

const CHANNEL_OPTIONS: Array<{
  value: ConversationLog['channel'];
  en: string;
  he: string;
}> = [
  { value: 'Phone', en: 'Phone Call', he: 'שיחת טלפון' },
  { value: 'WhatsApp', en: 'WhatsApp', he: 'וואטסאפ' },
  { value: 'In-Person', en: 'In-Person', he: 'פגישה פרונטלית' },
  { value: 'Video Call', en: 'Video Call', he: 'שיחת וידאו' },
  { value: 'Club Meeting', en: 'Club Meeting', he: 'פגישת מועדון' }
];

export const getTalkChannelLabel = (channel: ConversationLog['channel'], isHe: boolean) => {
  const found = CHANNEL_OPTIONS.find(c => c.value === channel);
  return found ? (isHe ? found.he : found.en) : channel;
};

export const getPlayerStatusToneClass = (status: Player['status']) => {
  switch (status) {
    case 'Active':
      return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70';
    case 'Injured':
      return 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800/70';
    case 'On Loan':
      return 'bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800/70';
    case 'Pending Renewal':
    case 'Negotiating':
      return 'bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border-amber-200 dark:border-amber-800/70';
    case 'Retired':
    case 'Left Agency':
      return 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-700';
    default:
      return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';
  }
};

export const getPlayerStatusDotClass = (status: Player['status']) => {
  switch (status) {
    case 'Active':
      return 'bg-emerald-500';
    case 'Injured':
      return 'bg-rose-500';
    case 'On Loan':
      return 'bg-sky-500';
    case 'Pending Renewal':
    case 'Negotiating':
      return 'bg-amber-500';
    case 'Retired':
    case 'Left Agency':
      return 'bg-zinc-400';
    default:
      return 'bg-slate-400';
  }
};

export const renderChannelIcon = (channel: ConversationLog['channel'], className = 'w-3.5 h-3.5') => {
  switch (channel) {
    case 'Phone':
      return <Phone className={className} />;
    case 'Video Call':
      return <Video className={className} />;
    case 'Club Meeting':
      return <Users className={className} />;
    default:
      return <MessageSquare className={className} />;
  }
};

export const PlayerTalkLogModal: React.FC<PlayerTalkLogModalProps> = ({
  isOpen,
  onClose,
  player,
  rosterType,
  onAddLog,
  onDeleteLog,
  onToggleActionDone,
  defaultAuthor,
  canEditPlayers = true,
  language
}) => {
  const isHe = language === 'he';
  const todayIso = new Date().toISOString().split('T')[0];

  const [date, setDate] = useState(todayIso);
  const [channel, setChannel] = useState<ConversationLog['channel']>('Phone');
  const [summary, setSummary] = useState('');
  const [nextAction, setNextAction] = useState('');
  const [nextActionDueDate, setNextActionDueDate] = useState('');
  const [loggedBy, setLoggedBy] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && player) {
      setDate(new Date().toISOString().split('T')[0]);
      setChannel('Phone');
      setSummary('');
      setNextAction('');
      setNextActionDueDate('');
      setLoggedBy((player.assignedAgent || defaultAuthor || 'Agent').slice(0, 128));
      setFormError(null);
    }
  }, [isOpen, player?.id, player?.assignedAgent, defaultAuthor]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const sortedLogs = useMemo(() => {
    const raw = Array.isArray(player?.talkLogs) ? player!.talkLogs! : [];
    return raw
      .map((entry, idx) => ({ entry, idx }))
      .sort((a, b) => {
        const cmp = (b.entry.date || '').localeCompare(a.entry.date || '');
        return cmp !== 0 ? cmp : b.idx - a.idx;
      })
      .map(item => item.entry);
  }, [player?.talkLogs]);

  if (!isOpen || !player) return null;

  const statusTranslations =
    rosterType === 'male' ? MALE_STATUS_TRANSLATIONS : STATUS_TRANSLATIONS;
  const statusLabel = statusTranslations[language][player.status] || player.status;
  const isAtLimit = sortedLogs.length >= MAX_PLAYER_TALK_LOGS;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditPlayers) return;
    if (!summary.trim()) {
      setFormError(
        isHe ? 'יש להזין סיכום קצר של השיחה או העדכון.' : 'Please enter a short summary of the talk or update.'
      );
      return;
    }
    if (isAtLimit) {
      setFormError(
        isHe
          ? `ניתן לשמור עד ${MAX_PLAYER_TALK_LOGS} רשומות שיחה לשחקן/ית. מחק/י רשומה ישנה כדי להוסיף חדשה.`
          : `Limit of ${MAX_PLAYER_TALK_LOGS} talk log entries reached. Delete an older entry to add a new one.`
      );
      return;
    }

    const trimmedAction = nextAction.trim().slice(0, 400);
    const newLog: ConversationLog = {
      id: `ptl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: (date || todayIso).slice(0, 32),
      channel,
      summary: summary.trim().slice(0, 1000),
      nextAction: trimmedAction,
      ...(trimmedAction && nextActionDueDate ? { nextActionDueDate: nextActionDueDate.slice(0, 32) } : {}),
      loggedBy: (loggedBy.trim() || player.assignedAgent || defaultAuthor || 'Agent').slice(0, 128)
    };

    onAddLog(player.id, rosterType, newLog);
    setSummary('');
    setNextAction('');
    setNextActionDueDate('');
    setFormError(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={isHe ? `יומן שיחות - ${player.name}` : `Talk Log - ${player.name}`}
    >
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 my-6 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-slate-900 dark:bg-gold-600 text-white shrink-0">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                  {isHe ? `יומן שיחות: ${player.name}` : `Talk Log: ${player.name}`}
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-bold ${getPlayerStatusToneClass(
                    player.status
                  )}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${getPlayerStatusDotClass(player.status)}`} />
                  <span>{statusLabel}</span>
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {getPlayerPlayingClubName(player) || (isHe ? 'שחקן/ית חופשי/ת' : 'Free Agent')} ·{' '}
                {sortedLogs.length} {isHe ? 'רשומות' : sortedLogs.length === 1 ? 'entry' : 'entries'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isHe ? 'סגור' : 'Close'}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {canEditPlayers && (
            <form
              onSubmit={handleSubmit}
              className="p-4 rounded-xl border border-gold-300/70 dark:border-gold-700/40 bg-gold-50/40 dark:bg-gold-950/15 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-gold-200 flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-gold-600 dark:text-gold-400" />
                  <span>{isHe ? 'הוספת רשומת שיחה / עדכון חדש' : 'Add Talk Log Entry'}</span>
                </span>
                <span className="text-[10px] font-mono-tabular text-slate-500 dark:text-slate-400">
                  {sortedLogs.length}/{MAX_PLAYER_TALK_LOGS}
                </span>
              </div>

              {formError && (
                <div className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isHe ? 'תאריך' : 'Date'}
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={e => setDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-gold-500/50"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isHe ? 'ערוץ' : 'Channel'}
                  </label>
                  <select
                    value={channel}
                    onChange={e => setChannel(e.target.value as ConversationLog['channel'])}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-gold-500/50"
                  >
                    {CHANNEL_OPTIONS.map(opt => (
                      <option key={opt.value} value={opt.value}>
                        {isHe ? opt.he : opt.en}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isHe ? 'נרשם על ידי' : 'Logged By'}
                  </label>
                  <input
                    type="text"
                    maxLength={128}
                    value={loggedBy}
                    onChange={e => setLoggedBy(e.target.value)}
                    placeholder={isHe ? 'שם הסוכן' : 'Agent name'}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-gold-500/50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isHe ? 'סיכום השיחה / סטטוס עדכני *' : 'Discussion Summary / Latest Update *'}
                </label>
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={summary}
                  onChange={e => {
                    setSummary(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder={
                    isHe
                      ? 'מה נאמר בשיחה, מה הסטטוס העדכני מול השחקן/ית, ההורים או המועדון...'
                      : 'Key points discussed with the player, family, or club — latest status update...'
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-gold-500/50"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isHe ? 'צעד הבא / מעקב' : 'Next Action / Follow-Up'}
                  </label>
                  <input
                    type="text"
                    maxLength={400}
                    value={nextAction}
                    onChange={e => setNextAction(e.target.value)}
                    placeholder={
                      isHe
                        ? 'לדוגמה: לדבר עם המועדון ביום חמישי; לשלוח הצעה מעודכנת'
                        : 'e.g. Call sporting director Thursday; send updated contract draft'
                    }
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-gold-500/50"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isHe ? 'תאריך יעד (אופציונלי)' : 'Due Date (Optional)'}
                  </label>
                  <input
                    type="date"
                    value={nextActionDueDate}
                    onChange={e => setNextActionDueDate(e.target.value)}
                    disabled={!nextAction.trim()}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-gold-500/50"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[10px] font-mono-tabular text-slate-400">
                  {summary.length}/1000
                </span>
                <button
                  type="submit"
                  disabled={isAtLimit}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-gold-600 dark:hover:bg-gold-500 disabled:opacity-50 text-white transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isHe ? 'שמור רשומה' : 'Save Talk Entry'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Timeline */}
          <div className="space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isHe ? 'היסטוריית שיחות (מהחדש לישן)' : 'Talk History (Newest First)'}
            </h3>

            {sortedLogs.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
                {isHe
                  ? 'עדיין לא נרשמו שיחות עבור שחקן/ית זה. הוסיפו את העדכון הראשון למעלה.'
                  : 'No talk entries logged yet for this player. Add the first update above.'}
              </div>
            ) : (
              <div className="space-y-2.5">
                {sortedLogs.map((entry, idx) => (
                  <div
                    key={entry.id}
                    className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                      idx === 0
                        ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-800/60'
                        : 'bg-slate-50/80 dark:bg-slate-800/45 border-slate-200 dark:border-slate-700/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 shrink-0">
                          {renderChannelIcon(entry.channel, 'w-3 h-3')}
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {getTalkChannelLabel(entry.channel, isHe)}
                        </span>
                        {idx === 0 && (
                          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-600 text-white">
                            {isHe ? 'אחרון' : 'Latest'}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                          {formatDatePretty(entry.date)} · {entry.loggedBy}
                        </span>
                        {canEditPlayers && onDeleteLog && (
                          <button
                            type="button"
                            onClick={() => onDeleteLog(player.id, rosterType, entry.id)}
                            title={isHe ? 'מחק רשומה' : 'Delete entry'}
                            className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap break-words">
                      {entry.summary}
                    </p>

                    {entry.nextAction && (
                      <div
                        className={`flex items-start justify-between gap-2 p-2 rounded-lg border text-[11px] font-medium ${
                          entry.nextActionDone
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200/80 dark:border-emerald-900/50 text-emerald-800 dark:text-emerald-300'
                            : 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-200/80 dark:border-amber-900/50 text-amber-900 dark:text-amber-300'
                        }`}
                      >
                        <div className="flex items-start gap-1.5 min-w-0 flex-1">
                          {entry.nextActionDone ? (
                            <Check className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <ArrowRight className="w-3.5 h-3.5 shrink-0 mt-0.5 rtl:rotate-180" />
                          )}
                          <div className="min-w-0 space-y-0.5">
                            <span className={entry.nextActionDone ? 'line-through opacity-75' : ''}>
                              <strong>{isHe ? 'צעד הבא:' : 'Next:'}</strong> {entry.nextAction}
                            </span>
                            {entry.nextActionDueDate && (
                              <div className="flex items-center gap-1 text-[10px] font-mono tabular-nums opacity-85">
                                <CalendarClock className="w-3 h-3 shrink-0" />
                                <span>
                                  {isHe ? 'יעד:' : 'Due:'} {formatDatePretty(entry.nextActionDueDate)}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                        {canEditPlayers && onToggleActionDone && (
                          <button
                            type="button"
                            onClick={() =>
                              onToggleActionDone(player.id, rosterType, entry.id, !entry.nextActionDone)
                            }
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 transition-colors ${
                              entry.nextActionDone
                                ? 'bg-white/80 dark:bg-slate-900/60 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 hover:bg-white'
                                : 'bg-white dark:bg-slate-900 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300 dark:hover:bg-emerald-950/60'
                            }`}
                          >
                            {entry.nextActionDone ? (
                              <>
                                <RotateCcw className="w-3 h-3" />
                                <span>{isHe ? 'החזר לפתוח' : 'Reopen'}</span>
                              </>
                            ) : (
                              <>
                                <Check className="w-3 h-3" />
                                <span>{isHe ? 'בוצע' : 'Done'}</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
