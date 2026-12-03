import type { ClepSitePreset } from '../types';

export const CLEP_PRESET_SITES: readonly ClepSitePreset[] = [
  {
    name: 'Philippine Law School (PLS) Legal Aid Clinic — Pasay City',
    address: '2941 F.B. Harrison Street, Pasay City, Metro Manila',
    category: 'PLS Clinic',
  },
  {
    name: 'IBP National Center for Legal Aid (NCLA)',
    address: 'IBP Building, 15 Doña Julia Vargas Ave, Ortigas Center, Pasig City',
    category: 'IBP NCLA',
  },
  {
    name: 'Pasay City Hall of Justice (RTC / MTC)',
    address: 'F.B. Harrison Street, Brgy. 76, Pasay City, Metro Manila',
    category: 'Trial Court',
  },
  {
    name: 'Manila Hall of Justice (RTC / MTC)',
    address: 'Arroceros Street, Ermita, Manila, Metro Manila',
    category: 'Trial Court',
  },
  {
    name: "Public Attorney's Office (PAO) — Pasay District Office",
    address: 'Hall of Justice, F.B. Harrison Street, Pasay City, Metro Manila',
    category: 'PAO District',
  },
  {
    name: "Public Attorney's Office (PAO) — Manila District Office",
    address: 'DOJ Agencies Building / Manila City Hall Annex, Ermita, Manila',
    category: 'PAO District',
  },
  {
    name: 'Office of the City Prosecutor — Pasay City',
    address: 'Hall of Justice, F.B. Harrison Street, Pasay City, Metro Manila',
    category: 'Prosecution',
  },
  {
    name: 'Supreme Court / Court of Appeals — Ermita, Manila',
    address: 'Padre Faura Street & Maria Orosa Street, Ermita, Manila',
    category: 'Appellate Court',
  },
  {
    name: 'Integrated Bar of the Philippines (IBP) — Pasay-Parañaque-Las Piñas-Muntinlupa Chapter',
    address: 'Hall of Justice, F.B. Harrison Street, Pasay City, Metro Manila',
    category: 'IBP Chapter',
  },
];

export const CLEP_ACTIVITY_CHIPS: readonly string[] = [
  'Client intake interview & legal consultation',
  'Drafted judicial affidavit & pleading',
  'Court hearing observation & docket notes',
  'Legal research & case brief preparation',
  'IBP NCLA Lawyer of the Day (LODI) clinic assistance',
  'Assisted walk-in indigent clients with documentation',
];

export function filterClepSites(query: string): ClepSitePreset[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...CLEP_PRESET_SITES];
  return CLEP_PRESET_SITES.filter(
    (site) =>
      site.name.toLowerCase().includes(q) ||
      site.address.toLowerCase().includes(q) ||
      site.category.toLowerCase().includes(q),
  );
}

/**
 * Checks whether a logged venue matches an official Philippine Law School,
 * IBP National Center for Legal Aid / LODI, RTC/MTC Hall of Justice, PAO,
 * City Prosecutor, or Supreme Court / Court of Appeals legal aid site.
 */
export function isVerifiedLegalAidSite(placeName: string, placeAddress = ''): boolean {
  const haystack = `${placeName} ${placeAddress}`.toLowerCase();
  return /philippine law school|pls\s+legal|legal aid clinic|ibp|national center for legal aid|ncla|lodi|hall of justice|\brtc\b|\bmtc\b|regional trial court|municipal trial court|public attorney|\bpao\b|city prosecutor|supreme court|court of appeals/.test(
    haystack,
  );
}

let googleMapsLoaderPromise: Promise<boolean> | null = null;

declare global {
  interface Window {
    google?: {
      maps?: {
        places?: {
          Autocomplete: new (
            input: HTMLInputElement,
            options?: {
              fields?: string[];
              componentRestrictions?: { country: string };
            },
          ) => {
            addListener: (event: string, handler: () => void) => void;
            getPlace: () => {
              name?: string;
              formatted_address?: string;
            };
          };
        };
      };
    };
  }
}

export function loadGoogleMapsPlacesScript(): Promise<boolean> {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim();
  if (!apiKey || typeof window === 'undefined') {
    return Promise.resolve(false);
  }
  if (window.google?.maps?.places) {
    return Promise.resolve(true);
  }
  if (googleMapsLoaderPromise) {
    return googleMapsLoaderPromise;
  }

  googleMapsLoaderPromise = new Promise<boolean>((resolve) => {
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places`;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(Boolean(window.google?.maps?.places));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });

  return googleMapsLoaderPromise;
}
