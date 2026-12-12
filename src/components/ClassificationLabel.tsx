import { Globe, Lock, ShieldAlert } from 'lucide-react';
import type { Classification } from '../types/aerospec';

interface ClassificationLabelProps {
  classification: Classification;
  compact?: boolean;
}

export function ClassificationLabel({ classification, compact = false }: ClassificationLabelProps) {
  if (classification === 'ITAR_EXPORT_CONTROLLED') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-mono font-semibold whitespace-nowrap shrink-0 ${
          compact ? 'text-[11px]' : 'text-xs'
        } text-[#EF4444]`}
      >
        <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>ITAR_EXPORT_CONTROLLED</span>
      </span>
    );
  }

  if (classification === 'INTERNAL_ENG') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-mono font-medium whitespace-nowrap shrink-0 ${
          compact ? 'text-[11px]' : 'text-xs'
        } text-[#F59E0B]`}
      >
        <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>INTERNAL_ENG</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono font-medium whitespace-nowrap shrink-0 ${
        compact ? 'text-[11px]' : 'text-xs'
      } text-[#10B981]`}
    >
      <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>PUBLIC</span>
    </span>
  );
}
