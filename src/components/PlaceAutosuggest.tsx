import { useEffect, useMemo, useRef, useState } from 'react';
import { Building2, MapPin, Search, Sparkles } from 'lucide-react';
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
            className="text-xs font-bold tracking-wide text-[#323338] uppercase"
          >
            CLEP Site / Court / Office
          </label>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#E5F2FF] px-2 py-0.5 text-[11px] font-semibold text-[#0073EA]">
            <Sparkles className="h-3 w-3" />
            {googlePlacesActive ? 'Google Places + CLEP Sites' : 'Instant CLEP Auto-Suggest'}
          </span>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#676879]" />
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
            placeholder="Search PamSU Legal Aid, RTC, PAO, or type any venue…"
            autoComplete="off"
            className="monday-input min-h-[44px] py-2.5 pr-3.5 pl-10 text-sm font-medium"
          />
        </div>

        {dropdownOpen && suggestions.length > 0 && (
          <div className="absolute right-0 left-0 z-30 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-[#D0D4E4] bg-white p-1.5 shadow-xl">
            <p className="px-2.5 py-1 text-[11px] font-semibold tracking-wide text-[#676879] uppercase">
              Suggested CLEP Sites
            </p>
            {suggestions.map((site) => (
              <button
                key={site.name}
                type="button"
                onClick={() => handleSelectPreset(site)}
                className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-[#F0F7FF]"
              >
                <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#E5F2FF] text-[#0073EA]">
                  <Building2 className="h-3.5 w-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-[#323338]">
                    {site.name}
                  </span>
                  <span className="block truncate text-xs text-[#676879]">{site.address}</span>
                </span>
                <span className="shrink-0 rounded-full bg-[#F6F7FB] px-2 py-0.5 text-[10px] font-semibold text-[#676879]">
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
          className="mb-1.5 block text-xs font-bold tracking-wide text-[#323338] uppercase"
        >
          Site Address
        </label>
        <div className="relative">
          <MapPin className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#676879]" />
          <input
            id={`${idPrefix}-place-address`}
            type="text"
            required
            value={placeAddress}
            onChange={(e) => onChangePlaceAddress(e.target.value)}
            placeholder="Street, Capitol Compound, City / Municipality, Province"
            className="monday-input min-h-[44px] py-2.5 pr-3.5 pl-10 text-sm"
          />
        </div>
      </div>
    </div>
  );
}
