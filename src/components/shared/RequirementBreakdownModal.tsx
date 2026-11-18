import React, { useState, useMemo } from 'react';
import { 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  FileText, 
  GraduationCap, 
  ExternalLink 
} from 'lucide-react';
import CustomModal from './CustomModal';

export interface BreakdownRequirementItem {
  id: string;
  code?: string;
  name: string;
  category?: string;
  status: string; // 'CLEARED' | 'PENDING' | 'SUBMITTED' | 'FLAGGED' | 'DEFICIENT' | 'Checked'
  remarks?: string | null;
  verifiedBy?: string | null;
  verifiedAt?: string | null;
  fileName?: string | null;
}

interface RequirementBreakdownModalProps {
  show: boolean;
  onClose: () => void;
  studentName: string;
  schoolId: string;
  course?: string;
  requirements: BreakdownRequirementItem[];
  progress: number;
  onViewProfile?: () => void;
}

export const RequirementBreakdownModal: React.FC<RequirementBreakdownModalProps> = ({
  show,
  onClose,
  studentName,
  schoolId,
  course,
  requirements,
  progress,
  onViewProfile,
}) => {
  const [filter, setFilter] = useState<'all' | 'pending' | 'cleared'>('all');

  const normalizedItems = useMemo(() => {
    return requirements.map((r) => {
      const isCleared = r.status === 'CLEARED' || r.status === 'Checked';
      const isSubmitted = r.status === 'SUBMITTED';
      const isDeficient = r.status === 'DEFICIENT' || r.status === 'FLAGGED';
      return {
        ...r,
        isCleared,
        isSubmitted,
        isDeficient,
        displayStatus: isCleared
          ? 'CLEARED'
          : isSubmitted
          ? 'SUBMITTED'
          : isDeficient
          ? 'DEFICIENT'
          : 'PENDING',
      };
    });
  }, [requirements]);

  const totalCount = normalizedItems.length;
  const clearedCount = normalizedItems.filter((i) => i.isCleared).length;
  const pendingCount = totalCount - clearedCount;
  const is100Percent = totalCount > 0 && clearedCount === totalCount;

  const filteredItems = useMemo(() => {
    if (filter === 'cleared') return normalizedItems.filter((i) => i.isCleared);
    if (filter === 'pending') return normalizedItems.filter((i) => !i.isCleared);
    return normalizedItems;
  }, [normalizedItems, filter]);

  return (
    <CustomModal
      show={show}
      onClose={onClose}
      title="Clearance Requirements Breakdown"
      subtitle={`${studentName} • ${schoolId} • ${course || 'General'}`}
      icon={GraduationCap}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-6">
        {/* Compliance & Automated Status Card */}
        <div
          className={`p-6 rounded-3xl border transition-all ${
            is100Percent
              ? 'bg-green-50/60 dark:bg-green-950/20 border-green-200 dark:border-green-900/30 text-green-900 dark:text-green-300'
              : 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/30 text-amber-900 dark:text-amber-300'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full bg-white dark:bg-gray-800 shadow-xs border border-current">
                  {is100Percent ? 'For review / For signing of clearance' : 'Pending Obligations'}
                </span>
                <span className="text-xs font-semibold opacity-75">
                  ({clearedCount} of {totalCount} Cleared)
                </span>
              </div>
              <h4 className="text-xl font-black tracking-tight">
                {is100Percent
                  ? 'Requirements 100% Complete — Eligible for Signing'
                  : `${pendingCount} Requirement${pendingCount === 1 ? '' : 's'} Remaining for Clearance`}
              </h4>
              <p className="text-xs opacity-80 mt-1">
                {is100Percent
                  ? 'Rule engine verified all prescribed obligations. Student clearance is ready for final signatory review.'
                  : 'Student must comply with the remaining items below before clearance can be signed.'}
              </p>
            </div>

            <div className="text-center sm:text-right shrink-0">
              <div className="text-3xl font-black tracking-tight">
                {progress}%
              </div>
              <div className="text-[10px] uppercase font-bold tracking-widest opacity-75">
                Formula: ({clearedCount}/{totalCount}) × 100
              </div>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-white/60 dark:bg-gray-800/60 h-2.5 rounded-full overflow-hidden mt-4">
            <div
              className={`h-full rounded-full transition-all duration-700 ${
                is100Percent ? 'bg-green-500' : progress > 50 ? 'bg-amber-500' : 'bg-red-500'
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-2 border-b border-gray-100 dark:border-gray-800 pb-2">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition ${
              filter === 'all'
                ? 'bg-primary-900 text-white dark:bg-primary-400 dark:text-gray-900'
                : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800'
            }`}
          >
            All Obligations ({totalCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter('pending')}
            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition ${
              filter === 'pending'
                ? 'bg-amber-600 text-white dark:bg-amber-500 dark:text-gray-900'
                : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800'
            }`}
          >
            Missing / Pending ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter('cleared')}
            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition ${
              filter === 'cleared'
                ? 'bg-green-600 text-white dark:bg-green-500 dark:text-gray-900'
                : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800'
            }`}
          >
            Cleared ({clearedCount})
          </button>
        </div>

        {/* Requirements List */}
        <div className="space-y-3 max-h-[45vh] overflow-y-auto pr-1">
          {filteredItems.length === 0 ? (
            <div className="text-center py-10 text-gray-400">
              <CheckCircle2 size={36} className="mx-auto mb-2 opacity-50" />
              <p className="text-xs uppercase font-bold tracking-widest">No requirements in this view</p>
            </div>
          ) : (
            filteredItems.map((item) => (
              <div
                key={item.id}
                className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  item.isCleared
                    ? 'bg-gray-50/40 dark:bg-gray-800/30 border-gray-100 dark:border-gray-800'
                    : 'bg-amber-50/30 dark:bg-amber-950/10 border-amber-200/60 dark:border-amber-900/30'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`p-2 rounded-xl shrink-0 mt-0.5 ${
                      item.isCleared
                        ? 'bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400'
                        : item.isSubmitted
                        ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
                        : item.isDeficient
                        ? 'bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400'
                        : 'bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {item.isCleared ? (
                      <CheckCircle2 size={16} />
                    ) : item.isSubmitted ? (
                      <FileText size={16} />
                    ) : item.isDeficient ? (
                      <AlertCircle size={16} />
                    ) : (
                      <Clock size={16} />
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-black text-gray-900 dark:text-gray-100 tracking-tight">
                        {item.name}
                      </span>
                      {item.category && (
                        <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                          {item.category}
                        </span>
                      )}
                      {item.code && (
                        <span className="text-[9px] font-mono text-gray-400">
                          ({item.code})
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-gray-500 dark:text-gray-400 mt-1">
                      {item.verifiedBy && (
                        <span className="inline-flex items-center gap-1 text-green-700 dark:text-green-400 font-medium">
                          <CheckCircle2 size={12} />
                          Verified by: {item.verifiedBy}
                        </span>
                      )}
                      {item.fileName && (
                        <span className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 font-medium">
                          <FileText size={12} />
                          Proof: {item.fileName}
                        </span>
                      )}
                      {item.remarks && (
                        <span className="italic">Note: "{item.remarks}"</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="shrink-0 sm:text-right">
                  <span
                    className={`inline-flex items-center px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                      item.isCleared
                        ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 border-green-200 dark:border-green-800'
                        : item.isSubmitted
                        ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800'
                        : item.isDeficient
                        ? 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800'
                        : 'bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800'
                    }`}
                  >
                    {item.displayStatus}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer controls */}
        <div className="pt-4 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between">
          <p className="text-[11px] text-gray-400 font-medium">
            Rule-based clearance updates automatically as requirements are verified.
          </p>
          <div className="flex items-center gap-3">
            {onViewProfile && (
              <button
                type="button"
                onClick={onViewProfile}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 transition"
              >
                <span>Full Profile</span>
                <ExternalLink size={12} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-primary-900 dark:bg-primary-400 text-white dark:text-gray-900 hover:opacity-90 transition"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </CustomModal>
  );
};

export default RequirementBreakdownModal;
