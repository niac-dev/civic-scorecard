// src/lib/utils.ts
// Shared utility functions for member display

// ===== GRADE COLOR CONFIGURATION =====
// Single source of truth for all grade colors across the app
export const GRADE_COLORS = {
  A: "#0A6F7A",  // deep blue-emerald
  B: "#2DA0A2",  // aqua-teal
  C: "#9CCB99",  // soft warm green (new midpoint)
  D: "#ccb254",  // muted yellow-green (smooth transition)
  F: "#A96A63",  // pale apricot-grey (soft negative)
  default: "#94A3B8"  // gray for N/A or unknown
} as const;

// Comprehensive grade to color mapping (includes +/- modifiers)
// Single source of truth for all grade color mappings across the app
export const GRADE_COLOR_MAP: Record<string, string> = {
  'A+': GRADE_COLORS.A,
  'A': GRADE_COLORS.A,
  'A-': GRADE_COLORS.A,
  'B+': GRADE_COLORS.B,
  'B': GRADE_COLORS.B,
  'B-': GRADE_COLORS.B,
  'C+': GRADE_COLORS.C,
  'C': GRADE_COLORS.C,
  'C-': GRADE_COLORS.C,
  'D+': GRADE_COLORS.D,
  'D': GRADE_COLORS.D,
  'D-': GRADE_COLORS.D,
  'F': GRADE_COLORS.F,
  'N/A': GRADE_COLORS.default,
  'Inc': GRADE_COLORS.default
};

// Members with incomplete grades — automatically determined by sworn_in_date
// Members sworn in within the last 3 months show "Inc" instead of letter grades
const INCOMPLETE_THRESHOLD_MONTHS = 3;

export function isGradeIncomplete(_bioguideId: string | unknown, swornInDate?: string | unknown): boolean {
  if (!swornInDate) return false;
  const dateStr = String(swornInDate).trim();
  if (!dateStr) return false;
  const sworn = new Date(dateStr);
  if (isNaN(sworn.getTime())) return false;
  const threshold = new Date();
  threshold.setMonth(threshold.getMonth() - INCOMPLETE_THRESHOLD_MONTHS);
  return sworn > threshold;
}

// Photo URL helper - uses unitedstates.github.io for higher resolution images
export type PhotoSize = 'original' | '450x550' | '225x275';

// Bioguide IDs that have incorrect photos on unitedstates.github.io
// These members will use their photo_url from congress.gov instead
const PHOTO_SKIP_LIST = new Set([
  'M001226', // Robert Menendez Jr. - unitedstates.github.io shows his father instead
]);

// Local photo overrides — stored in /public, take precedence over unitedstates.github.io
const LOCAL_PHOTO_OVERRIDES: Record<string, string> = {
  A000383: '/Sen_Armstrong.jpg',
};

export function getPhotoUrl(
  bioguideId: string | undefined,
  size: PhotoSize = '225x275'
): string {
  if (!bioguideId) return '';
  if (LOCAL_PHOTO_OVERRIDES[bioguideId]) return LOCAL_PHOTO_OVERRIDES[bioguideId];
  // Skip unitedstates.github.io for members with known incorrect photos
  if (PHOTO_SKIP_LIST.has(bioguideId)) return '';
  return `https://unitedstates.github.io/images/congress/${size}/${bioguideId}.jpg`;
}

const NAME_TO_CODE: Record<string, string> = {
  "alabama": "AL", "alaska": "AK", "arizona": "AZ", "arkansas": "AR",
  "california": "CA", "colorado": "CO", "connecticut": "CT", "delaware": "DE",
  "district of columbia": "DC", "florida": "FL", "georgia": "GA", "hawaii": "HI",
  "idaho": "ID", "illinois": "IL", "indiana": "IN", "iowa": "IA",
  "kansas": "KS", "kentucky": "KY", "louisiana": "LA", "maine": "ME",
  "maryland": "MD", "massachusetts": "MA", "michigan": "MI", "minnesota": "MN",
  "mississippi": "MS", "missouri": "MO", "montana": "MT", "nebraska": "NE",
  "nevada": "NV", "new hampshire": "NH", "new jersey": "NJ", "new mexico": "NM",
  "new york": "NY", "north carolina": "NC", "north dakota": "ND", "ohio": "OH",
  "oklahoma": "OK", "oregon": "OR", "pennsylvania": "PA", "rhode island": "RI",
  "south carolina": "SC", "south dakota": "SD", "tennessee": "TN", "texas": "TX",
  "utah": "UT", "vermont": "VT", "virginia": "VA", "washington": "WA",
  "west virginia": "WV", "wisconsin": "WI", "wyoming": "WY"
};

// Non-voting House delegates — they can cosponsor legislation but cannot vote on the floor
const NON_VOTING_DELEGATE_STATES = new Set([
  "Puerto Rico",
  "Virgin Islands",
  "American Samoa",
  "Guam",
  "Northern Mariana Islands",
  "District of Columbia",
]);

export function isNonVotingDelegate(member: { chamber?: unknown; state?: unknown }): boolean {
  if (String(member.chamber ?? "").toUpperCase() !== "HOUSE") return false;
  return NON_VOTING_DELEGATE_STATES.has(String(member.state ?? ""));
}

export function stateCodeOf(s: string | undefined): string {
  const raw = (s ?? "").trim();
  if (!raw) return "";
  const hit = NAME_TO_CODE[raw.toLowerCase()];
  return hit ?? raw.toUpperCase();
}

export function partyLabel(p?: string) {
  const raw = (p ?? "").trim();
  if (!raw) return "";
  const s = raw.toLowerCase();
  if (s.startsWith("democ")) return "Democrat";
  return raw
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

// Maps independents to their caucus party for tallies and filtering
// Kiley (K000401) caucuses with Republicans; Sanders (S000033) and King (K000383) caucus with Democrats
const INDEPENDENT_CAUCUS: Record<string, string> = {
  K000401: "Republican", // Kevin Kiley
  S000033: "Democrat",   // Bernie Sanders
  K000383: "Democrat",   // Angus King
};

export function partyCaucus(party?: string, bioguideId?: string): string {
  const label = partyLabel(party);
  if (label === "Independent" && bioguideId && INDEPENDENT_CAUCUS[bioguideId]) {
    return INDEPENDENT_CAUCUS[bioguideId];
  }
  return label;
}

export function partyBadgeStyle(p?: string) {
  const label = partyLabel(p).toLowerCase();

  // Solid colors with white text for D/R
  if (label.startsWith("rep")) {
    return {
      color: "#FFFFFF",
      backgroundColor: "#DC2626", // red-600
      borderColor: "#DC2626",
    };
  }
  if (label.startsWith("dem")) {
    return {
      color: "#FFFFFF",
      backgroundColor: "#2563EB", // blue-600
      borderColor: "#2563EB",
    };
  }

  // Keep subtle styling for independents and others
  const base = label.startsWith("ind") ? "#10B981" : "#94A3B8";
  return {
    color: base,
    backgroundColor: `${base}1A`, // ~10% alpha
    borderColor: `${base}66`,     // ~40% alpha
  };
}

export function gradeColor(grade: string): string {
  const g = (grade || "").trim().toUpperCase();
  if (g.startsWith("A")) return GRADE_COLORS.A;
  if (g.startsWith("B")) return GRADE_COLORS.B;
  if (g.startsWith("C")) return GRADE_COLORS.C;
  if (g.startsWith("D")) return GRADE_COLORS.D;
  if (g.startsWith("F")) return GRADE_COLORS.F;
  return GRADE_COLORS.default;
}

export function gradeTextColor(grade: string): string {
  const g = (grade || "").trim().toUpperCase();
  if (g.startsWith("A")) return "#ffffff"; // white for dark teal-green
  if (g.startsWith("B")) return "#ffffff"; // white for deep teal
  if (g.startsWith("C")) return "#4b5563"; // dark gray for medium green
  if (g.startsWith("D")) return "#4b5563"; // dark gray for light sage
  if (g.startsWith("F")) return "#4b5563"; // dark gray for pale sage-beige
  return "#4b5563"; // dark gray for unknown
}

export function isTruthy(val: unknown): boolean {
  if (val === undefined || val === null) return false;
  if (typeof val === "boolean") return val;
  if (typeof val === "number") return val !== 0;
  const s = String(val).toLowerCase().trim();
  return s === "true" || s === "yes" || s === "1";
}

export function isTrue(val: unknown): boolean {
  return isTruthy(val);
}

/** Check if a bill is tracker-only (should not appear in scorecard/map/member modal) */
export function isTrackerOnly(meta: { tracker_only?: boolean | number | string } | undefined): boolean {
  if (!meta) return false;
  return isTruthy(meta.tracker_only);
}

export function chamberColor(ch?: string): string {
  switch (ch) {
    case "HOUSE":
      return "#b2c74a";
    case "SENATE":
      return "#857eab";
    default:
      return "#94A3B8";
  }
}

export function inferChamber(meta: { bill_number?: string; chamber?: string; display_name?: string; short_title?: string; vote_tallies?: string } | undefined, col: string): "HOUSE" | "SENATE" | "" {
  if (!meta) return "";

  const chamberValue = (meta.chamber || "").toString().trim().toUpperCase();

  // If chamber is explicitly HOUSE or SENATE, use that
  if (chamberValue === "HOUSE") return "HOUSE";
  if (chamberValue === "SENATE") return "SENATE";

  // Infer from bill number prefix first (check multiple fields)
  // This ensures H.R. bills are always HOUSE and S. bills are always SENATE,
  // even if they were voted on in both chambers
  const bn = (meta.bill_number || meta.display_name || meta.short_title || col || "").toString().trim();
  if (bn.startsWith("H.R.") || bn.startsWith("H.") || bn.startsWith("H ")) return "HOUSE";
  if (bn.startsWith("S.") || bn.startsWith("S ")) return "SENATE";

  // Check vote_tallies to see if both chambers voted
  const voteTallies = (meta.vote_tallies || "").toLowerCase();
  const hasHouseVote = voteTallies.includes("house");
  const hasSenateVote = voteTallies.includes("senate");

  // If both chambers voted, treat as multi-chamber (return empty string)
  if (hasHouseVote && hasSenateVote) {
    return "";
  }

  // If chamber was explicitly empty and we couldn't infer, treat as multi-chamber
  return "";
}

type BillMetaLike = {
  bill_number?: string;
  action_types?: string;
  points?: string | number;
  vote_points?: string | number;
  vote_tallies?: string;
};

/** True when vote_tallies records a vote in both the House and the Senate. */
export function votedInBothChambers(meta: { vote_tallies?: string } | undefined): boolean {
  const t = (meta?.vote_tallies || "").toLowerCase();
  return t.includes("house") && t.includes("senate");
}

/**
 * Chamber a bill was introduced in, from its bill number alone (H.Con.Res.86 → HOUSE).
 * Unlike inferChamber this ignores the explicit chamber override, which is blanked
 * for bills voted in both chambers.
 */
export function billOriginChamber(meta: BillMetaLike | undefined, col: string): "HOUSE" | "SENATE" | "" {
  const bn = (meta?.bill_number || col || "").toString().trim().toUpperCase().replace(/^\d+\./, "");
  if (bn.startsWith("H.") || bn.startsWith("H ") || bn.startsWith("H_")) return "HOUSE";
  if (bn.startsWith("S.") || bn.startsWith("S ") || bn.startsWith("S_")) return "SENATE";
  return "";
}

/** Members can only cosponsor bills introduced in their own chamber. */
export function memberCanCosponsor(meta: BillMetaLike | undefined, col: string, memberChamber: string | undefined): boolean {
  const origin = billOriginChamber(meta, col);
  return !origin || !memberChamber || origin === memberChamber.toUpperCase();
}

/**
 * Max points this member could earn on a bill. For a combined cosponsor + vote bill
 * voted in both chambers, members of the other chamber can only earn the vote share
 * (e.g. senators: 2 of H.Con.Res.86's 7 points).
 */
export function memberMaxPoints(meta: BillMetaLike | undefined, col: string, memberChamber: string | undefined): number {
  const full = Number(meta?.points || 0);
  const isCosponsor = (meta?.action_types || "").includes("cosponsor");
  if (isCosponsor && !memberCanCosponsor(meta, col, memberChamber)) {
    const votePts = Number(meta?.vote_points || 0);
    if (votePts > 0) return votePts;
  }
  return full;
}

/**
 * A bill voted in both chambers applies to everyone, except members with no recorded
 * value at all (and no not-in-office flag): their chamber's roll call isn't in the data,
 * e.g. senators on H.Con.Res.89 before its Senate vote is entered. Showing those rows
 * would read as "Has Not Cosponsored, 0/7" for something a senator can't do.
 */
export function missingBicameralVote(meta: BillMetaLike | undefined, col: string, row: Record<string, unknown>): boolean {
  if (!votedInBothChambers(meta)) return false;
  const raw = row[col];
  const blank = raw === null || raw === undefined || raw === "";
  const notInOffice = Number(row[`${col}_not_in_office`] ?? 0) === 1;
  return blank && !notInOffice;
}

export function formatDate(dateStr: string): string {
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const monthNameToNumber: Record<string, number> = {
    'jan': 1, 'january': 1,
    'feb': 2, 'february': 2,
    'mar': 3, 'march': 3,
    'apr': 4, 'april': 4,
    'may': 5,
    'jun': 6, 'june': 6,
    'jul': 7, 'july': 7,
    'aug': 8, 'august': 8,
    'sep': 9, 'sept': 9, 'september': 9,
    'oct': 10, 'october': 10,
    'nov': 11, 'november': 11,
    'dec': 12, 'december': 12
  };

  // Check for formats with dashes
  if (dateStr.includes('-')) {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      // Check if it's D-Mon-YYYY format (e.g., "9-Jan-2025")
      if (isNaN(Number(parts[1]))) {
        const day = parseInt(parts[0], 10);
        const monthNum = monthNameToNumber[parts[1].toLowerCase()];
        const year = parseInt(parts[2], 10);

        if (monthNum && !isNaN(day) && !isNaN(year)) {
          return `${monthNames[monthNum - 1]} ${day}, ${year}`;
        }
      } else {
        // ISO format: YYYY-MM-DD
        const year = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10);
        const day = parseInt(parts[2], 10);

        if (month >= 1 && month <= 12) {
          return `${monthNames[month - 1]} ${day}, ${year}`;
        }
      }
    }
  }

  // Parse dates in format: M/D/YY or M/D/YYYY or MM/DD/YY or MM/DD/YYYY
  const parts = dateStr.split('/');
  if (parts.length === 3) {
    const month = parseInt(parts[0], 10);
    const day = parseInt(parts[1], 10);
    let year = parseInt(parts[2], 10);

    // Convert 2-digit year to 4-digit
    if (year < 100) {
      year += year < 50 ? 2000 : 1900;
    }

    if (month >= 1 && month <= 12) {
      return `${monthNames[month - 1]} ${day}, ${year}`;
    }
  }

  return dateStr;
}

export function extractVoteInfo(meta: { vote_result?: string; vote_tallies?: string; vote_date?: string; introduced_date?: string } | undefined): { voteResult?: string; voteDate?: string; dateIntroduced?: string } {
  if (!meta) return {};

  // Use the exact language from vote_tallies as the status
  const voteResult = meta.vote_tallies ? String(meta.vote_tallies).trim() : undefined;

  // Get date introduced from metadata field
  const dateIntroduced = meta.introduced_date;
  const formattedIntroducedDate = dateIntroduced ? formatDate(dateIntroduced) : undefined;

  return { voteResult, voteDate: undefined, dateIntroduced: formattedIntroducedDate };
}
