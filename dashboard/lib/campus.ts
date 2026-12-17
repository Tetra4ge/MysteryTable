export interface CampusHub {
  campusId: string;
  name: string;
  lat: number;
  lng: number;
}

export const DEFAULT_CAMPUS_ID = "blr-koramangala";

export const CAMPUS_HUBS: CampusHub[] = [
  {
    campusId: "blr-koramangala",
    name: "Koramangala / Indiranagar",
    lat: 12.9352,
    lng: 77.6245,
  },
  {
    campusId: "blr-hsr",
    name: "HSR / Bellandur",
    lat: 12.9116,
    lng: 77.6474,
  },
  {
    campusId: "del-north-campus",
    name: "North Campus",
    lat: 28.688,
    lng: 77.2111,
  },
];

const ALLOWLISTED_DOMAINS = new Set([
  "campus.ac.in",
  "bits-pilani.ac.in",
  "iiitb.ac.in",
  "christuniversity.in",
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

export function getCampusHub(campusId: string | null | undefined): CampusHub {
  return CAMPUS_HUBS.find((hub) => hub.campusId === campusId) ?? CAMPUS_HUBS[0];
}
