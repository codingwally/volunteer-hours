import { Clock } from 'lucide-react';
import { HOURS_12, MINUTES_60, PERIODS, pad2 } from '../lib/time';
import type { TimeParts, TimePeriod } from '../types';

interface ExactTimePickerProps {
  idPrefix: string;
  label: string;
  accentColor?: string;
  value: TimeParts;
  onChange: (next: TimeParts) => void;
}

export function ExactTimePicker({
  idPrefix,
  label,
  accentColor = '#0073EA',
  value,
  onChange,
}: ExactTimePickerProps) {
  return (
    <div className="rounded-xl border border-[#E6E9EF] bg-[#FAFBFD] p-3.5">
      <div className="mb-2.5 flex items-center gap-2">
        <span
          className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-white"
          style={{ backgroundColor: accentColor }}
        >
          <Clock className="h-3.5 w-3.5" />
        </span>
        <span className="text-xs font-bold tracking-wide text-[#323338] uppercase">{label}</span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div>
          <label
            htmlFor={`${idPrefix}-hour`}
            className="mb-1 block text-[11px] font-medium text-[#676879]"
          >
            Hour
          </label>
          <select
            id={`${idPrefix}-hour`}
            aria-label={`${label} Hour`}
            value={value.hour}
            onChange={(e) => onChange({ ...value, hour: Number(e.target.value) })}
            className="monday-select mono-num min-h-[44px] w-full px-3 text-sm font-semibold"
          >
            {HOURS_12.map((hr) => (
              <option key={hr} value={hr}>
                {hr}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-minute`}
            className="mb-1 block text-[11px] font-medium text-[#676879]"
          >
            Exact Min
          </label>
          <select
            id={`${idPrefix}-minute`}
            aria-label={`${label} Minute`}
            value={value.minute}
            onChange={(e) => onChange({ ...value, minute: Number(e.target.value) })}
            className="monday-select mono-num min-h-[44px] w-full px-3 text-sm font-semibold"
          >
            {MINUTES_60.map((min) => (
              <option key={min} value={min}>
                {pad2(min)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-period`}
            className="mb-1 block text-[11px] font-medium text-[#676879]"
          >
            AM / PM
          </label>
          <select
            id={`${idPrefix}-period`}
            aria-label={`${label} AM or PM`}
            value={value.period}
            onChange={(e) => onChange({ ...value, period: e.target.value as TimePeriod })}
            className="monday-select min-h-[44px] w-full px-3 text-sm font-bold"
          >
            {PERIODS.map((period) => (
              <option key={period} value={period}>
                {period}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
