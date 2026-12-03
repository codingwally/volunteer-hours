import { useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  Heart,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { toggleLogReaction } from '../lib/api';
import {
  formatDisplayDate,
  formatHoursNumber,
  formatMinutesAsHoursMins,
  getAvatarColor,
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold tracking-wide text-[#8A3FC9] uppercase">
            Live CLEP Cohort Stream
          </p>
          <h1 className="font-display mt-0.5 text-2xl font-extrabold text-[#323338]">
            Cohort Social Feed
          </h1>
          <p className="mt-0.5 text-sm text-[#676879]">
            Real-time volunteer duties &amp; snapshots across the CLEP cohort
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[#E6E9EF] bg-white px-4 py-2 text-xs font-bold text-[#323338] shadow-xs transition hover:border-[#D0D4E4]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin text-[#0073EA]' : ''}`} />
          Refresh Feed
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#676879]" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search cohort posts by student, @username, court, or clinic…"
          className="monday-input min-h-[44px] py-2.5 pr-4 pl-10 text-sm"
        />
      </div>

      {/* Feed Cards */}
      {filteredFeed.length === 0 ? (
        <div className="monday-card flex flex-col items-center justify-center px-6 py-12 text-center">
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F5ECFC] text-[#8A3FC9]">
            <Users className="h-7 w-7" />
          </span>
          <h2 className="font-display mt-3 text-base font-bold text-[#323338]">
            {searchQuery ? 'No matching cohort updates' : 'Cohort feed is waiting for its first post'}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-[#676879]">
            {searchQuery
              ? 'Try another student name, court, or legal aid keyword.'
              : 'As soon as students log CLEP volunteer hours, their updates appear right here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredFeed.map((item) => {
            const avatarBg = getAvatarColor(item.username);
            const initials = getInitials(item.full_name);

            return (
              <article key={item.id} className="monday-card overflow-hidden">
                {/* Post Header */}
                <div className="flex items-start justify-between gap-3 p-4 pb-3 sm:p-5 sm:pb-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-sm font-extrabold text-white shadow-xs"
                      style={{ backgroundColor: avatarBg }}
                    >
                      {initials}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-1.5">
                        <h2 className="truncate text-sm font-extrabold text-[#323338]">
                          {item.full_name}
                        </h2>
                        <span className="text-xs font-semibold text-[#676879]">
                          @{item.username}
                        </span>
                      </div>
                      <p className="mono-num mt-0.5 text-[11px] text-[#8D90A1]">
                        {item.logged_at_manila}
                      </p>
                    </div>
                  </div>

                  <span className="mono-num shrink-0 rounded-full bg-[#00C875] px-3 py-1 text-xs font-extrabold text-white shadow-xs">
                    +{formatHoursNumber(item.exact_hours)} hrs
                  </span>
                </div>

                {/* Location & Schedule Strip */}
                <div className="mx-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl bg-[#F6F7FB] px-3.5 py-2.5 text-xs sm:mx-5">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#323338]">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0073EA]" />
                    <span>{item.place_name}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#676879]">
                    <Calendar className="h-3.5 w-3.5 shrink-0" />
                    {formatDisplayDate(item.clep_date)}
                  </span>
                  <span className="mono-num inline-flex items-center gap-1 text-[#676879]">
                    <Clock className="h-3.5 w-3.5 shrink-0" />
                    {item.time_in} – {item.time_out} ({formatMinutesAsHoursMins(item.exact_minutes)})
                  </span>
                </div>

                {/* Activity Body */}
                <div className="px-4 pt-3 pb-3 sm:px-5">
                  <p className="text-sm leading-relaxed whitespace-pre-wrap text-[#323338]">
                    {item.activity}
                  </p>
                  <p className="mt-1 text-xs text-[#8D90A1]">{item.place_address}</p>
                </div>

                {/* Attached Volunteer Proof Photo (Tap-to-Zoom Lightbox) */}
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
                    className="group relative block w-full overflow-hidden border-y border-[#EEF0F5] bg-[#10131C]/5 text-left"
                  >
                    <img
                      src={item.photo_url}
                      alt={`${item.full_name} volunteering at ${item.place_name}`}
                      loading="lazy"
                      className="max-h-[420px] w-full object-cover transition duration-300 group-hover:scale-[1.01]"
                    />
                    <span className="absolute right-3 bottom-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                      Tap to zoom
                    </span>
                  </button>
                )}

                {/* Facebook-Style Reaction Bar */}
                <div className="flex items-center justify-between border-t border-[#EEF0F5] px-4 py-2.5 sm:px-5">
                  <button
                    type="button"
                    onClick={() => void handleToggleReaction(item)}
                    className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                      item.reacted_by_me
                        ? 'bg-[#FDECEF] text-[#E2445C]'
                        : 'bg-[#F6F7FB] text-[#676879] hover:bg-[#EEF0F5] hover:text-[#323338]'
                    }`}
                  >
                    <Heart
                      className={`h-4 w-4 transition ${
                        item.reacted_by_me ? 'fill-[#E2445C] text-[#E2445C] scale-110' : ''
                      }`}
                    />
                    <span>{item.reacted_by_me ? 'Applauded' : 'Applaud'}</span>
                    <span className="mono-num rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-extrabold text-[#323338]">
                      {item.reaction_count}
                    </span>
                  </button>

                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00A35F]">
                    <Sparkles className="h-3.5 w-3.5" />
                    Credited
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
