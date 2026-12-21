export interface CampusHub {
  campusId: string;
  name: string;
  city: string;
  lat: number;
  lng: number;
  collegesHint?: string;
  isCustom?: boolean;
}

export interface CityPreset {
  city: string;
  lat: number;
  lng: number;
}

export const DEFAULT_CAMPUS_ID = "blr-koramangala";
const CUSTOM_HUBS_STORAGE_KEY = "mysterytable_custom_campus_hubs_v1";

export const CITY_CENTER_PRESETS: CityPreset[] = [
  { city: "Coimbatore", lat: 11.0168, lng: 76.9558 },
  { city: "Erode", lat: 11.3395, lng: 77.7204 },
  { city: "Bengaluru", lat: 12.9716, lng: 77.5946 },
  { city: "Chennai", lat: 13.0827, lng: 80.2707 },
  { city: "Delhi", lat: 28.6139, lng: 77.209 },
  { city: "Hyderabad", lat: 17.385, lng: 78.4867 },
  { city: "Mumbai", lat: 19.076, lng: 72.8777 },
  { city: "Pune", lat: 18.5204, lng: 73.8567 },
  { city: "Kochi", lat: 9.9312, lng: 76.2673 },
];

export const CAMPUS_HUBS: CampusHub[] = [
  {
    campusId: "cbe-peelamedu",
    name: "Peelamedu / Hope College",
    city: "Coimbatore",
    lat: 11.0246,
    lng: 77.0028,
    collegesHint: "PSG Tech, CIT, KG College, Hindustan",
  },
  {
    campusId: "cbe-rspuram",
    name: "RS Puram / Race Course",
    city: "Coimbatore",
    lat: 11.0072,
    lng: 76.9516,
    collegesHint: "GCT, Bharathiar, Race Course, Brookefields",
  },
  {
    campusId: "erd-broughroad",
    name: "Brough Road / Central Erode",
    city: "Erode",
    lat: 11.3395,
    lng: 77.7204,
    collegesHint: "Erode Arts, Vasavi, Reliance Mall",
  },
  {
    campusId: "erd-thindal",
    name: "Perundurai Rd / Thindal",
    city: "Erode",
    lat: 11.325,
    lng: 77.69,
    collegesHint: "Velalar Tech, Kongu, Nandha",
  },
  {
    campusId: "blr-koramangala",
    name: "Koramangala / Indiranagar",
    city: "Bengaluru",
    lat: 12.9352,
    lng: 77.6245,
    collegesHint: "Christ, Jyoti Nivas, St. Joseph's",
  },
  {
    campusId: "blr-hsr",
    name: "HSR / Bellandur",
    city: "Bengaluru",
    lat: 12.9116,
    lng: 77.6474,
    collegesHint: "IIIT-B, Krupanidhi, New Horizon",
  },
  {
    campusId: "del-north-campus",
    name: "North Campus",
    city: "Delhi",
    lat: 28.688,
    lng: 77.2111,
    collegesHint: "SRCC, St. Stephen's, Hansraj, Hindu",
  },
  {
    campusId: "hyd-gachibowli",
    name: "Gachibowli / Madhapur",
    city: "Hyderabad",
    lat: 17.4456,
    lng: 78.3497,
    collegesHint: "IIIT-H, UoH, ISB, CBIT",
  },
  {
    campusId: "hyd-jubileehills",
    name: "Jubilee / Banjara Hills",
    city: "Hyderabad",
    lat: 17.423,
    lng: 78.426,
    collegesHint: "St. Francis, Little Flower, Nizam, Villa Marie",
  },
];

const ALLOWLISTED_DOMAINS = new Set([
  "campus.ac.in",
  "bits-pilani.ac.in",
  "iiitb.ac.in",
  "christuniversity.in",
  "psgtech.ac.in",
  "cit.edu.in",
  "kct.ac.in",
  "skct.edu.in",
  "amrita.edu",
  "kongu.ac.in",
  "kongu.edu",
  "velalarengg.ac.in",
  "nandhaengg.org",
  "iiit.ac.in",
  "uohyd.ac.in",
  "isb.edu",
  "cbit.ac.in",
  "sfc.ac.in",
  "bits-hyderabad.ac.in",
]);

const ACADEMIC_SUFFIX_RE = /(\.edu|\.ac\.in|\.edu\.in)$/i;

export function extractEmailDomain(email: string): string {
  const normalized = email.trim().toLowerCase();
  const atIndex = normalized.lastIndexOf("@");
  if (atIndex <= 0 || atIndex === normalized.length - 1) {
    return "";
  }
  return normalized.slice(atIndex + 1);
}

export function isAcademicEmail(email: string): boolean {
  const domain = extractEmailDomain(email);
  if (!domain) {
    return false;
  }
  return ACADEMIC_SUFFIX_RE.test(domain) || ALLOWLISTED_DOMAINS.has(domain);
}

export function slugifyCustomHubId(name: string, city: string): string {
  const raw = `${city}-${name}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 38);
  return `custom-${raw || "campus-hub"}`;
}

export function loadCustomHubs(): CampusHub[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(CUSTOM_HUBS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CampusHub =>
        Boolean(item) &&
        typeof item.campusId === "string" &&
        typeof item.name === "string" &&
        typeof item.city === "string" &&
        typeof item.lat === "number" &&
        typeof item.lng === "number"
    );
  } catch {
    return [];
  }
}

export function saveCustomHub(hub: CampusHub): CampusHub[] {
  if (typeof window === "undefined") {
    return [];
  }
  const normalized: CampusHub = {
    ...hub,
    campusId: hub.campusId.startsWith("custom-")
      ? hub.campusId
      : slugifyCustomHubId(hub.name, hub.city),
    name: hub.name.trim(),
    city: hub.city.trim(),
    isCustom: true,
  };
  const existing = loadCustomHubs().filter((h) => h.campusId !== normalized.campusId);
  const next = [normalized, ...existing].slice(0, 20);
  window.localStorage.setItem(CUSTOM_HUBS_STORAGE_KEY, JSON.stringify(next));
  return next;
}

export function getAllCampusHubs(customHubs: CampusHub[] = []): CampusHub[] {
  const seen = new Set<string>();
  const combined: CampusHub[] = [];
  for (const hub of [...CAMPUS_HUBS, ...customHubs]) {
    if (!seen.has(hub.campusId)) {
      seen.add(hub.campusId);
      combined.push(hub);
    }
  }
  return combined;
}

export function groupHubsByCity(hubs: CampusHub[]): Array<{ city: string; hubs: CampusHub[] }> {
  const groups = new Map<string, CampusHub[]>();
  for (const hub of hubs) {
    const key = hub.isCustom ? "Your Custom Hubs" : hub.city || "Other Cities";
    const list = groups.get(key) ?? [];
    list.push(hub);
    groups.set(key, list);
  }
  return Array.from(groups.entries()).map(([city, list]) => ({ city, hubs: list }));
}

export function getCampusHub(
  campusId: string | null | undefined,
  customHubs: CampusHub[] = []
): CampusHub {
  const all = getAllCampusHubs(customHubs);
  return (
    all.find((hub) => hub.campusId === campusId) ??
    CAMPUS_HUBS.find((hub) => hub.campusId === DEFAULT_CAMPUS_ID) ??
    CAMPUS_HUBS[0]
  );
}

export function buildHubInviteUrl(
  hub: CampusHub,
  origin: string,
  targetPath: "/login" | "/lobby" = "/login"
): string {
  const url = new URL(targetPath, origin);
  url.searchParams.set("hub", hub.campusId);
  if (hub.isCustom) {
    url.searchParams.set("hubName", hub.name);
    url.searchParams.set("hubCity", hub.city);
    url.searchParams.set("hubLat", hub.lat.toFixed(4));
    url.searchParams.set("hubLng", hub.lng.toFixed(4));
  }
  return url.toString();
}

export function parseHubFromSearchParams(params: {
  get: (key: string) => string | null;
}): CampusHub | null {
  const hubId = params.get("hub");
  if (!hubId) return null;

  const builtIn = CAMPUS_HUBS.find((h) => h.campusId === hubId);
  if (builtIn) return builtIn;

  const hubName = params.get("hubName");
  const hubCity = params.get("hubCity");
  const latRaw = Number(params.get("hubLat"));
  const lngRaw = Number(params.get("hubLng"));

  if (
    hubId.startsWith("custom-") &&
    hubName &&
    hubCity &&
    Number.isFinite(latRaw) &&
    Number.isFinite(lngRaw)
  ) {
    return {
      campusId: hubId,
      name: hubName,
      city: hubCity,
      lat: latRaw,
      lng: lngRaw,
      isCustom: true,
    };
  }

  return null;
}
