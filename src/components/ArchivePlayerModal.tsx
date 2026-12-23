import React, { useState, useEffect } from 'react';
import { Archive, X, AlertCircle } from 'lucide-react';
import { Language, Player, PlayerStatus } from '../types/player';
import { MALE_STATUS_TRANSLATIONS, STATUS_TRANSLATIONS } from '../translations/translations';

interface ArchivePlayerModalProps {
  isOpen: boolean;
  onClose: () => void;
  player: Player | null;
  rosterType: 'female' | 'male';
  initialStatus?: 'Left Agency' | 'Retired';
  onConfirmArchive: (
    player: Player,
    rosterType: 'female' | 'male',
    nextStatus: 'Left Agency' | 'Retired',
    archiveReason: string,
    archivedAt: string
  ) => void;
  language: Language;
}

const MAX_ARCHIVE_REASON_LEN = 1024;

export const ArchivePlayerModal: React.FC<ArchivePlayerModalProps> = ({
  isOpen,
  onClose,
  player,
  rosterType,
  initialStatus,
  onConfirmArchive,
  language
}) => {
  const isHe = language === 'he';
  const isMale = rosterType === 'male';
  const statusMap = isMale ? MALE_STATUS_TRANSLATIONS[language] : STATUS_TRANSLATIONS[language];

  const [selectedStatus, setSelectedStatus] = useState<'Left Agency' | 'Retired'>('Left Agency');
  const [archivedAt, setArchivedAt] = useState<string>(new Date().toISOString().split('T')[0]);
  const [archiveReason, setArchiveReason] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !player) return;
    const defaultStatus: 'Left Agency' | 'Retired' =
      initialStatus ||
      (player.status === 'Retired' ? 'Retired' : 'Left Agency');
    setSelectedStatus(defaultStatus);
    setArchivedAt(player.archivedAt || new Date().toISOString().split('T')[0]);
    setArchiveReason(player.archiveReason || '');
    setError(null);
  }, [isOpen, player, initialStatus]);

  if (!isOpen || !player) return null;

  const isAlreadyArchived = player.status === 'Retired' || player.status === 'Left Agency';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedReason = archiveReason.trim().slice(0, MAX_ARCHIVE_REASON_LEN);
    if (!cleanedReason) {
      setError(
        isHe
          ? 'נא לכתוב בקצרה מה קרה לפני ההעברה לארכיון.'
          : 'Please add a brief note explaining what happened before archiving.'
      );
      return;
    }
    const cleanDate = archivedAt.trim() || new Date().toISOString().split('T')[0];
    onConfirmArchive(player, rosterType, selectedStatus, cleanedReason, cleanDate);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/70 flex items-center justify-center shrink-0">
              <Archive className="w-4 h-4 text-amber-700 dark:text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {isAlreadyArchived
                  ? isHe
                    ? 'עדכון פרטי ארכיון'
                    : 'Update Archive Details'
                  : isHe
                  ? 'העברה לארכיון הסוכנות'
                  : 'Move Player to Archive'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {player.name} · {player.clubName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isHe ? 'סגור' : 'Close'}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 text-xs text-slate-600 dark:text-slate-300 leading-relaxed flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 mt-0.5" />
            <span>
              {isHe
                ? 'השחקן/ית יוסתר/תוסתר מרשימות הסגל הפעילות ומההתראות, אך יישמר/תישמר בארכיון עם כל ההיסטוריה למקרה של חזרה לסוכנות.'
                : 'This player will be hidden from the active roster and alerts, and kept safely in the Archive with full history in case they return to the agency.'}
            </span>
          </div>

          {/* Status Choice */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              {isHe ? 'סטטוס סיום *' : 'Archive Status *'}
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {(['Left Agency', 'Retired'] as const).map(st => {
                const isSelected = selectedStatus === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setSelectedStatus(st)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all text-center ${
                      isSelected
                        ? 'bg-slate-900 dark:bg-gold-600 text-white border-slate-900 dark:border-gold-600 shadow-xs'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    {statusMap[st as PlayerStatus] || st}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Archive Date */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              {isHe ? 'תאריך עזיבה / פרישה' : 'Exit / Retirement Date'}
            </label>
            <input
              type="date"
              value={archivedAt}
              onChange={e => setArchivedAt(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono-tabular"
            />
          </div>

          {/* What Happened Note */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                {isHe ? 'מה קרה? (סיבה והערות) *' : 'What happened? (Reason & Notes) *'}
              </label>
              <span className="text-[10px] font-mono-tabular text-slate-400">
                {archiveReason.length}/{MAX_ARCHIVE_REASON_LEN}
              </span>
            </div>
            <textarea
              rows={4}
              maxLength={MAX_ARCHIVE_REASON_LEN}
              value={archiveReason}
              onChange={e => {
                setArchiveReason(e.target.value);
                if (error) setError(null);
              }}
              placeholder={
                selectedStatus === 'Retired'
                  ? isHe
                    ? 'לדוגמה: פרשה מכדורגל מקצועני עקב פציעה / לימודים / החלטה אישית...'
                    : 'e.g. Retired from professional football due to injury / studies / personal decision...'
                  : isHe
                  ? 'לדוגמה: עבר/ה לסוכן אחר, סיום ייצוג בהסכמה הדדית, דלת פתוחה לחזרה...'
                  : 'e.g. Signed with another agency, mutual termination, open door to return...'
              }
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-gold-500/60 resize-none"
            />
            {error && (
              <p className="mt-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                {error}
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {isHe ? 'ביטול' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-gold-600 dark:hover:bg-gold-500 text-white shadow-xs transition-colors"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>
                {isAlreadyArchived
                  ? isHe
                    ? 'שמור עדכון בארכיון'
                    : 'Save Archive Update'
                  : isHe
                  ? 'העבר לארכיון והסתר'
                  : 'Archive & Hide Player'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
