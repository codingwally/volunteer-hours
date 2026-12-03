import type { ClepSitePreset } from '../types';

export const CLEP_PRESET_SITES: readonly ClepSitePreset[] = [
  {
    name: 'PamSU Legal Aid Clinic',
    address: 'Pampanga State University Main Campus, Bacolor, Pampanga',
    category: 'Law School Clinic',
  },
  {
    name: 'RTC City of San Fernando Pampanga',
    address: 'Hall of Justice, Capitol Compound, City of San Fernando, Pampanga',
    category: 'Regional Trial Court',
  },
  {
    name: 'MTC San Fernando',
    address: 'Hall of Justice, Capitol Compound, City of San Fernando, Pampanga',
    category: 'Municipal Trial Court',
  },
  {
    name: 'Hall of Justice Capitol Compound',
    address: 'Capitol Compound, Sto. Niño, City of San Fernando, Pampanga',
    category: 'Judicial Complex',
  },
  {
    name: 'PAO Pampanga District Office',
    address: 'Hall of Justice Annex, Capitol Compound, City of San Fernando, Pampanga',
    category: "Public Attorney's Office",
  },
  {
    name: 'Office of the Provincial Prosecutor',
    address: 'Capitol Compound, City of San Fernando, Pampanga',
    category: 'Prosecution Office',
  },
  {
    name: 'Barangay Legal Aid Desk',
    address: 'Barangay Hall Legal Aid Station, Pampanga',
    category: 'Community Legal Aid',
  },
];

export const CLEP_ACTIVITY_CHIPS: readonly string[] = [
  'Client intake interview & legal consultation',
  'Drafted judicial affidavit & supporting pleading',
  'Court hearing observation & docket notes',
  'Legal research & case brief preparation',
  'Assisted walk-in indigent clients with documentation',
  'Barangay legal literacy & notarization assistance',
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
