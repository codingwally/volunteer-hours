import { useEffect, useMemo, useRef, useState } from 'react';
import { Building2, MapPin, Search } from 'lucide-react';
import { filterClepSites, loadGoogleMapsPlacesScript } from '../lib/places';
import type { ClepSitePreset } from '../types';

interface PlaceAutosuggestProps {
  idPrefix: string;
  placeName: string;
  placeAddress: string;
  onChangePlaceName: (value: string) => void;
  onChangePlaceAddress: (value: string) => void;
}

export function PlaceAutosuggest({
  idPrefix,
  placeName,
  placeAddress,
  onChangePlaceName,
  onChangePlaceAddress,
}: PlaceAutosuggestProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [googlePlacesActive, setGooglePlacesActive] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const suggestions = useMemo(() => filterClepSites(placeName), [placeName]);

  useEffect(() => {
    let active = true;
    void loadGoogleMapsPlacesScript().then((loaded) => {
      if (!active || !loaded || !nameInputRef.current || !window.google?.maps?.places) {
        return;
      }
      setGooglePlacesActive(true);
      const autocomplete = new window.google.maps.places.Autocomplete(nameInputRef.current, {
        fields: ['name', 'formatted_address'],
        componentRestrictions: { country: 'ph' },
      });
      autocomplete.addListener('place_changed', () => {
        const place = autocomplete.getPlace();
        if (place.name) onChangePlaceName(place.name);
        if (place.formatted_address) onChangePlaceAddress(place.formatted_address);
        setDropdownOpen(false);
      });
    });
    return () => {
      active = false;
    };
  }, [onChangePlaceName, onChangePlaceAddress]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  const handleSelectPreset = (site: ClepSitePreset) => {
    onChangePlaceName(site.name);
    onChangePlaceAddress(site.address);
    setDropdownOpen(false);
  };

  return (
    <div ref={containerRef} className="space-y-3">
      <div className="relative">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label
            htmlFor={`${idPrefix}-place-name`}
            className="text-[11px] font-bold tracking-[0.08em] text-[#0B1120] uppercase"
          >
            Legal Aid Site / Court / Office
          </label>
          <span className="rounded-full border border-[#C69214]/40 bg-[#C69214]/12 px-2.5 py-0.5 text-[10px] font-bold text-[#0B1120]">
            {googlePlacesActive ? 'Google Places + PLS Sites' : 'PLS & Manila/Pasay Directory'}
          </span>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#0B1120]/45" />
          <input
            ref={nameInputRef}
            id={`${idPrefix}-place-name`}
            type="text"
            required
            value={placeName}
            onFocus={() => setDropdownOpen(true)}
            onChange={(e) => {
              onChangePlaceName(e.target.value);
              setDropdownOpen(true);
            }}
            placeholder="Search PLS Legal Aid Clinic, Pasay/Manila RTC, PAO, or type any venue…"
            autoComplete="off"
            className="pls-input min-h-[44px] py-2.5 pr-3.5 pl-10 text-sm font-medium"
          />
        </div>

        {dropdownOpen && suggestions.length > 0 && (
          <div className="absolute right-0 left-0 z-30 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-[#0B1120]/15 bg-[#FAF9F6] p-1.5 shadow-2xl">
            <p className="px-2.5 py-1 text-[10px] font-bold tracking-[0.1em] text-[#0B1120]/50 uppercase">
              Philippine Law School &amp; Metro Manila Sites
            </p>
            {suggestions.map((site) => (
              <button
                key={site.name}
                type="button"
                onClick={() => handleSelectPreset(site)}
                className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-[#0B1120]/[0.06]"
              >
                <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#0B1120] text-[#C69214]">
                  <Building2 className="h-3.5 w-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-[#0B1120]">
                    {site.name}
                  </span>
                  <span className="block truncate text-xs text-[#0B1120]/60">{site.address}</span>
                </span>
                <span className="shrink-0 rounded-full border border-[#0B1120]/10 bg-[#FAF9F6] px-2 py-0.5 text-[10px] font-semibold text-[#0B1120]/65">
                  {site.category}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-place-address`}
          className="mb-1.5 block text-[11px] font-bold tracking-[0.08em] text-[#0B1120] uppercase"
        >
          Site Address
        </label>
        <div className="relative">
          <MapPin className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#0B1120]/45" />
          <input
            id={`${idPrefix}-place-address`}
            type="text"
            required
            value={placeAddress}
            onChange={(e) => onChangePlaceAddress(e.target.value)}
            placeholder="Street, District, City (e.g., Pasay City or Ermita, Manila)"
            className="pls-input min-h-[44px] py-2.5 pr-3.5 pl-10 text-sm"
          />
        </div>
      </div>
    </div>
  );
}
