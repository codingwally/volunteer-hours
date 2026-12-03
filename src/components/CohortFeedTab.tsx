import { useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  Heart,
  MapPin,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import { toggleLogReaction } from '../lib/api';
import {
  formatDisplayDate,
  formatHoursNumber,
  formatMinutesAsHoursMins,
  getInitials,
} from '../lib/time';
import type { CohortFeedItem, StudentProfile } from '../types';
import type { LightboxImage } from './PhotoLightbox';

interface CohortFeedTabProps {
  student: StudentProfile;
  feed: CohortFeedItem[];
  onFeedChange: (nextFeed: CohortFeedItem[]) => void;
  onRefresh: () => void;
  refreshing: boolean;
  onInspectPhoto: (image: LightboxImage) => void;
}

export function CohortFeedTab({
  student,
  feed,
  onFeedChange,
  onRefresh,
  refreshing,
  onInspectPhoto,
}: CohortFeedTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const filteredFeed = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return feed;
    return feed.filter(
      (item) =>
        item.full_name.toLowerCase().includes(q) ||
        item.username.toLowerCase().includes(q) ||
        item.place_name.toLowerCase().includes(q) ||
        item.place_address.toLowerCase().includes(q) ||
        item.activity.toLowerCase().includes(q),
    );
  }, [feed, searchQuery]);

  const handleToggleReaction = async (item: CohortFeedItem) => {
    if (togglingId === item.id) return;
    setTogglingId(item.id);

    const optimisticReacted = !item.reacted_by_me;
    const optimisticCount = Math.max(0, item.reaction_count + (optimisticReacted ? 1 : -1));
    const previous = feed;

    onFeedChange(
      feed.map((row) =>
        row.id === item.id
          ? { ...row, reacted_by_me: optimisticReacted, reaction_count: optimisticCount }
          : row,
      ),
    );

    try {
      const result = await toggleLogReaction(item.id, student.id);
      onFeedChange(
        feed.map((row) =>
          row.id === item.id
            ? {
                ...row,
                reacted_by_me: result.reacted,
                reaction_count: result.reaction_count,
              }
            : row,
        ),
      );
    } catch {
      onFeedChange(previous);
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5 animate-fade-up">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="text-[#FAF9F6]">
          <p className="text-[11px] font-bold tracking-[0.14em] text-[#C69214] uppercase">
            Philippine Law School · Cohort Stream
          </p>
          <h1 className="font-editorial mt-1 text-2xl font-bold sm:text-3xl">
            CLEP Cohort Feed
          </h1>
          <p className="mt-1 text-xs text-[#FAF9F6]/70 sm:text-sm">
            Real-time legal aid duties &amp; snapshots from PLS classmates
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#FAF9F6]/20 bg-[#0B1120]/75 px-4 py-2 text-xs font-bold text-[#FAF9F6] backdrop-blur-sm transition hover:border-[#C69214] hover:text-[#C69214]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin text-[#C69214]' : ''}`} />
          Refresh Feed
        </button>
      </div>

      {/* Search Bar */}
      <div className="pls-card p-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#0B1120]/45" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search classmates, @username, court, or legal aid site…"
            className="pls-input min-h-[42px] border-0 bg-transparent py-2 pr-4 pl-10 text-sm focus:ring-0"
          />
        </div>
      </div>

      {/* Feed Stream */}
      {filteredFeed.length === 0 ? (
        <div className="pls-card flex flex-col items-center justify-center px-6 py-12 text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#0B1120] text-[#C69214]">
            <Users className="h-6 w-6" />
          </span>
          <h2 className="font-editorial mt-3 text-lg font-bold text-[#0B1120]">
            {searchQuery ? 'No matching posts found' : 'Waiting for the first PLS CLEP update'}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-[#0B1120]/65">
            {searchQuery
              ? 'Try searching another student name, court, or legal aid clinic.'
              : 'As soon as PLS students log their CLEP hours, their posts will appear here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredFeed.map((item) => {
            const initials = getInitials(item.full_name);

            return (
              <article key={item.id} className="pls-card overflow-hidden">
                {/* Post Header */}
                <div className="flex items-start justify-between gap-3 p-4 pb-3 sm:p-5 sm:pb-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B1120] text-xs font-extrabold text-[#C69214]">
                      {initials}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-1.5">
                        <h2 className="truncate text-sm font-extrabold text-[#0B1120]">
                          {item.full_name}
                        </h2>
                        <span className="text-xs font-medium text-[#0B1120]/55">
                          @{item.username}
                        </span>
                      </div>
                      <p className="tabular-nums mt-0.5 text-[11px] text-[#0B1120]/50">
                        {item.logged_at_manila}
                      </p>
                    </div>
                  </div>

                  <span className="tabular-nums shrink-0 rounded-full bg-[#C69214] px-3 py-1 text-xs font-extrabold text-[#0B1120]">
                    +{formatHoursNumber(item.exact_hours)} hrs
                  </span>
                </div>

                {/* Location & Time Strip */}
                <div className="mx-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-[#0B1120]/8 bg-[#0B1120]/[0.035] px-3.5 py-2.5 text-xs sm:mx-5">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#0B1120]">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C69214]" />
                    <span>{item.place_name}</span>
                  </span>
                  <span className="tabular-nums inline-flex items-center gap-1 text-[#0B1120]/65">
                    <Calendar className="h-3.5 w-3.5 shrink-0" />
                    {formatDisplayDate(item.clep_date)}
                  </span>
                  <span className="tabular-nums inline-flex items-center gap-1 text-[#0B1120]/65">
                    <Clock className="h-3.5 w-3.5 shrink-0" />
                    {item.time_in} – {item.time_out} ({formatMinutesAsHoursMins(item.exact_minutes)})
                  </span>
                </div>

                {/* Activity Notes */}
                <div className="px-4 pt-3 pb-3 sm:px-5">
                  <p className="text-sm leading-relaxed whitespace-pre-wrap text-[#0B1120]/90">
                    {item.activity}
                  </p>
                  <p className="mt-1 text-xs text-[#0B1120]/50">{item.place_address}</p>
                </div>

                {/* Attached Proof Photo (Tap-to-Zoom Lightbox) */}
                {item.photo_url && (
                  <button
                    type="button"
                    onClick={() =>
                      onInspectPhoto({
                        url: item.photo_url!,
                        title: `${item.full_name} (@${item.username}) — ${item.place_name}`,
                        subtitle: `${formatDisplayDate(item.clep_date)} · ${item.time_in} – ${item.time_out} (+${formatHoursNumber(item.exact_hours)} hrs)`,
                      })
                    }
                    className="group relative block w-full overflow-hidden border-y border-[#0B1120]/10 bg-[#0B1120]/5 text-left"
                  >
                    <img
                      src={item.photo_url}
                      alt={`${item.full_name} volunteering at ${item.place_name}`}
                      loading="lazy"
                      className="max-h-[420px] w-full object-cover transition duration-300 group-hover:scale-[1.01]"
                    />
                    <span className="absolute right-3 bottom-3 rounded-full bg-[#0B1120]/80 px-2.5 py-1 text-[11px] font-semibold text-[#FAF9F6] backdrop-blur-xs">
                      Tap to zoom
                    </span>
                  </button>
                )}

                {/* Applause / Like Toggle Bar */}
                <div className="flex items-center justify-between border-t border-[#0B1120]/8 px-4 py-2.5 sm:px-5">
                  <button
                    type="button"
                    onClick={() => void handleToggleReaction(item)}
                    className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                      item.reacted_by_me
                        ? 'bg-[#0B1120] text-[#C69214]'
                        : 'border border-[#0B1120]/12 bg-[#FAF9F6] text-[#0B1120]/75 hover:border-[#C69214] hover:text-[#0B1120]'
                    }`}
                  >
                    <Heart
                      className={`h-4 w-4 transition ${
                        item.reacted_by_me ? 'fill-[#C69214] text-[#C69214]' : ''
                      }`}
                    />
                    <span>{item.reacted_by_me ? 'Applauded' : 'Applaud'}</span>
                    <span
                      className={`tabular-nums rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                        item.reacted_by_me
                          ? 'bg-[#C69214] text-[#0B1120]'
                          : 'bg-[#0B1120]/8 text-[#0B1120]'
                      }`}
                    >
                      {item.reaction_count}
                    </span>
                  </button>

                  <span className="text-[11px] font-bold tracking-wide text-[#0B1120]/45 uppercase">
                    PLS CLEP
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
