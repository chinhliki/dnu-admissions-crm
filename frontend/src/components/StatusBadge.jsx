import React from 'react';
import { STATUS_META, INTEREST_META, getDocProgress } from '../utils/labels';

export function StatusDot({ status }) {
  const meta = STATUS_META[status] || { label: status, dot: 'bg-slate-400', text: 'text-slate-700' };
  return (
    <span className={`inline-flex items-center gap-1.5 text-[12.5px] font-medium whitespace-nowrap ${meta.text}`}>
      <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

export function InterestTag({ level }) {
  const meta = INTEREST_META[level] || INTEREST_META.WARM;
  return (
    <span className={`inline-block text-[11.5px] font-medium px-2 py-0.5 rounded whitespace-nowrap ${meta.cls}`}>
      {meta.label}
    </span>
  );
}

export function DocProgressBadge({
  checklist,
  uploadedDocTypes = null,
  documentCount = 0,
  compact = false,
}) {
  const { submitted, total, pct, submittedLabels, missingLabels } = getDocProgress(
    checklist,
    uploadedDocTypes
  );
  const barColor =
    submitted === 0
      ? 'bg-slate-200'
      : submitted >= 4
      ? 'bg-emerald-600'
      : 'bg-dnu-navy';
  const textColor =
    submitted === 0
      ? 'text-slate-400'
      : submitted >= 4
      ? 'text-emerald-700 font-semibold'
      : 'text-slate-700 font-medium';

  const tooltip =
    submitted === 0
      ? 'Chưa nộp mục hồ sơ nào'
      : `Đã nộp (${submitted}/${total}): ${submittedLabels.join(', ')}${
          missingLabels.length > 0 ? ` | Còn thiếu: ${missingLabels.join(', ')}` : ''
        }`;

  return (
    <div className="inline-flex flex-col gap-1 min-w-[78px]" title={tooltip}>
      <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
        <span className={textColor}>
          {submitted}/{total} mục
        </span>
        {!compact && documentCount > 0 && (
          <span className="text-[11px] text-slate-400">{documentCount} ảnh</span>
        )}
      </div>
      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
