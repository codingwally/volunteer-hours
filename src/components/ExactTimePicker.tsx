import { Clock } from 'lucide-react';
import { HOURS_12, MINUTES_60, PERIODS, pad2 } from '../lib/time';
import type { TimeParts, TimePeriod } from '../types';

interface ExactTimePickerProps {
  idPrefix: string;
  label: string;
  value: TimeParts;
  onChange: (next: TimeParts) => void;
}

export function ExactTimePicker({
  idPrefix,
  label,
  value,
  onChange,
}: ExactTimePickerProps) {
  return (
    <div className="rounded-2xl border border-[#09090B]/10 bg-[#FAF9F6] p-3.5">
      <div className="mb-2.5 flex items-center gap-2">
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#09090B] text-[#C69214]">
          <Clock className="h-3.5 w-3.5" />
        </span>
        <span className="text-[11px] font-bold tracking-[0.08em] text-[#09090B] uppercase">
          {label}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div>
          <label
            htmlFor={`${idPrefix}-hour`}
            className="mb-1 block text-[11px] font-semibold text-[#09090B]/55"
          >
            Hour
          </label>
          <select
            id={`${idPrefix}-hour`}
            aria-label={`${label} Hour`}
            value={value.hour}
            onChange={(e) => onChange({ ...value, hour: Number(e.target.value) })}
            className="ot-select tabular-nums min-h-[42px] w-full bg-white px-3 text-sm font-bold"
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
            className="mb-1 block text-[11px] font-semibold text-[#09090B]/55"
          >
            Minute
          </label>
          <select
            id={`${idPrefix}-minute`}
            aria-label={`${label} Minute`}
            value={value.minute}
            onChange={(e) => onChange({ ...value, minute: Number(e.target.value) })}
            className="ot-select tabular-nums min-h-[42px] w-full bg-white px-3 text-sm font-bold"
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
            className="mb-1 block text-[11px] font-semibold text-[#09090B]/55"
          >
            AM / PM
          </label>
          <select
            id={`${idPrefix}-period`}
            aria-label={`${label} AM or PM`}
            value={value.period}
            onChange={(e) => onChange({ ...value, period: e.target.value as TimePeriod })}
            className="ot-select min-h-[42px] w-full bg-white px-3 text-sm font-bold"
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
