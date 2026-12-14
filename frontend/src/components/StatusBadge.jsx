import React from 'react';
import { STATUS_META, INTEREST_META } from '../utils/labels';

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
