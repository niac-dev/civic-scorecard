// src/lib/warPowers.ts
// Consolidated Iran War Powers vote logic.
//
// The set of resolutions that count toward the consolidated tally is driven by
// the `war_powers_consolidated` column in scores_columns_meta.csv: any bill
// column whose meta has a truthy value there is included. Each column is filtered
// by chamber so House lawmakers only see House votes and Senate lawmakers only
// see Senate votes; a resolution with no explicit chamber (e.g. H.Con.Res.86,
// which was voted in BOTH chambers) is shown to everyone, using the
// chamber-appropriate date parsed out of vote_tallies.

import type { Row, Meta } from "./types";

export type WarPowersVoteState = "yes" | "no" | "none";

export type WarPowersVote = {
  col: string;
  shortDate: string; // compact label, e.g. "6/3"
  fullDate: string; // tooltip label, e.g. "June 3, 2026"
  sortKey: number; // timestamp for chronological ordering
};

export type WarPowersSummary = {
  votedYes: boolean; // voted yes on at least one consolidated resolution
  hasData: boolean; // cast a yes OR no on at least one (i.e. was in office to vote)
};

function truthy(v: unknown): boolean {
  if (v === true) return true;
  const s = String(v ?? "").trim().toLowerCase();
  return s === "1" || s === "true" || s === "yes" || s === "y" || s === "x";
}

// Pull the chamber-appropriate vote date out of a vote_tallies string such as
// "Passed House (215-208), June 03, 2026 | Passed Senate (50-48), June 23, 2026"
// or a single-segment "Failed Senate (47-52), April 15, 2026".
function parseChamberDate(
  tallies: string,
  chamber: "HOUSE" | "SENATE"
): { shortDate: string; fullDate: string; sortKey: number } | null {
  const segs = (tallies || "")
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);
  if (segs.length === 0) return null;

  const wantHouse = chamber === "HOUSE";
  // Prefer the segment that names the member's chamber; otherwise fall back to a
  // segment that names neither chamber (e.g. "Failed by tie (212-212), ...").
  let seg = segs.find((s) => (wantHouse ? /\bHouse\b/i.test(s) : /\bSenate\b/i.test(s)));
  if (!seg) seg = segs.find((s) => !/\b(House|Senate)\b/i.test(s));
  if (!seg) return null;

  const m = seg.match(/([A-Z][a-z]+)\s+(\d{1,2}),\s*(\d{4})/);
  if (!m) return null;
  const [, mon, day, year] = m;
  const d = new Date(`${mon} ${day}, ${year}`);
  if (isNaN(d.getTime())) return null;

  return {
    shortDate: `${d.getMonth() + 1}/${d.getDate()}`,
    fullDate: `${mon} ${Number(day)}, ${year}`,
    sortKey: d.getTime(),
  };
}

// All consolidated war-powers vote columns that apply to a chamber, sorted
// chronologically by the chamber-specific vote date.
export function consolidatedWarPowersVotes(
  metaByCol: Map<string, Meta>,
  chamber: "HOUSE" | "SENATE"
): WarPowersVote[] {
  const out: WarPowersVote[] = [];
  metaByCol.forEach((m, col) => {
    if (!truthy((m as Record<string, unknown>).war_powers_consolidated)) return;
    const mc = String(m.chamber || "").trim().toUpperCase();
    if (mc && mc !== chamber) return; // chamber-specific resolution
    const d = parseChamberDate(String(m.vote_tallies || m.vote_date || ""), chamber);
    out.push({
      col,
      shortDate: d?.shortDate ?? "",
      fullDate: d?.fullDate ?? "",
      sortKey: d?.sortKey ?? 0,
    });
  });
  return out.sort((a, b) => a.sortKey - b.sortKey);
}

// How a member voted on a single war-powers column.
// A positive score means a yea vote; 0 with no flags means a nay; an absent /
// present / not-in-office flag (or empty value) means they did not cast a vote.
export function warPowersVoteState(member: Row, col: string): WarPowersVoteState {
  const rec = member as Record<string, unknown>;
  if (Number(rec[`${col}_not_in_office`] ?? 0) === 1) return "none";
  const v = rec[col];
  if (v === null || v === undefined || v === "") return "none";
  if (Number(rec[`${col}_absent`] ?? 0) === 1) return "none";
  if (Number(rec[`${col}_present`] ?? 0) === 1) return "none";
  return Number(v) > 0 ? "yes" : "no";
}

// Roll a member's votes across the consolidated set into a single summary.
export function warPowersSummary(member: Row, votes: WarPowersVote[]): WarPowersSummary {
  let votedYes = false;
  let hasData = false;
  for (const v of votes) {
    const st = warPowersVoteState(member, v.col);
    if (st === "yes") {
      votedYes = true;
      hasData = true;
    } else if (st === "no") {
      hasData = true;
    }
  }
  return { votedYes, hasData };
}

// ---------------------------------------------------------------------------
// Record shape: one label for a member's whole consolidated war powers record.
//
//   supporter  voted to end the war on every vote they cast
//   around     voted against at first, then yes on every vote after the first yes
//   wavered    switched back and forth, or backed away after supporting
//   opponent   voted against ending the war every time
//
// Absences, "present" votes and votes before the member took office are skipped.
export type WarPowersRecordKind = "supporter" | "around" | "wavered" | "opponent";

export type WarPowersRecordVote = WarPowersVote & { state: WarPowersVoteState };

export type WarPowersRecord = {
  kind: WarPowersRecordKind | null; // null when they cast no yes/no vote
  votes: WarPowersRecordVote[]; // chronological, including "none" entries
  yes: number;
  cast: number;
  firstYesIndex: number; // index into votes, -1 if none
  sentence: string;
};

export const WAR_POWERS_RECORD_LABELS: Record<WarPowersRecordKind, string> = {
  supporter: "Consistent supporter",
  around: "Came around",
  wavered: "Wavered",
  opponent: "Consistent opponent",
};

export const WAR_POWERS_RECORD_DESCRIPTIONS: Record<WarPowersRecordKind, string> = {
  supporter: "Voted to end the war on every war powers vote they cast.",
  around: "Voted against at first, then voted to end the war on every vote after their first yes.",
  wavered: "Switched back and forth, or backed away after supporting it.",
  opponent: "Voted against ending the war every time.",
};

// Chip tints: scorecard grade colors (teal A, green C, gold D, rose F), lightened
export const WAR_POWERS_RECORD_COLORS: Record<WarPowersRecordKind, { bar: string; bg: string; fg: string }> = {
  supporter: { bar: "#0A6F7A", bg: "#DDEFF0", fg: "#0A4F57" },
  around: { bar: "#9CCB99", bg: "#E5F2E4", fg: "#2F5E2C" },
  wavered: { bar: "#ccb254", bg: "#F4EED6", fg: "#6B5A1A" },
  opponent: { bar: "#A96A63", bg: "#F2E4E2", fg: "#7A4540" },
};

export const WAR_POWERS_RECORD_ORDER: WarPowersRecordKind[] = ["supporter", "around", "wavered", "opponent"];

function timesWord(n: number): string {
  return n === 1 ? "once" : n === 2 ? "twice" : `${n} times`;
}

function monthDay(fullDate: string): string {
  // "June 3, 2026" -> "June 3"
  return fullDate.replace(/,\s*\d{4}$/, "");
}

export function warPowersRecord(member: Row, votes: WarPowersVote[]): WarPowersRecord {
  const recVotes: WarPowersRecordVote[] = votes.map((v) => ({ ...v, state: warPowersVoteState(member, v.col) }));
  const castStates = recVotes.filter((v) => v.state !== "none");
  const yes = castStates.filter((v) => v.state === "yes").length;
  const cast = castStates.length;
  const firstYesIndex = recVotes.findIndex((v) => v.state === "yes");

  let kind: WarPowersRecordKind | null = null;
  if (cast > 0) {
    if (yes === cast) kind = "supporter";
    else if (yes === 0) kind = "opponent";
    else {
      const noAfterFirstYes = recVotes.slice(firstYesIndex).some((v) => v.state === "no");
      kind = noAfterFirstYes ? "wavered" : "around";
    }
  }

  let sentence = "";
  if (kind === "supporter") {
    sentence = cast === 1 ? "Voted to end the war on the one war powers vote they cast." : `Voted to end the war on all ${cast} war powers votes they cast.`;
  } else if (kind === "opponent") {
    sentence = cast === 1 ? "Voted against ending the war on the one war powers vote they cast." : `Voted against ending the war on all ${cast} war powers votes they cast.`;
  } else if (kind === "around") {
    const noBefore = recVotes.slice(0, firstYesIndex).filter((v) => v.state === "no").length;
    const lastCastIndex = recVotes.map((v) => v.state !== "none").lastIndexOf(true);
    const when = monthDay(recVotes[firstYesIndex].fullDate);
    sentence =
      firstYesIndex === lastCastIndex
        ? `Voted against ending the war ${timesWord(noBefore)}, then voted to end it on the most recent vote${when ? `, ${when}` : ""}.`
        : `Voted against ending the war ${timesWord(noBefore)}, then voted to end it on every vote${when ? ` from ${when}` : ""} on.`;
  } else if (kind === "wavered") {
    const last = [...recVotes].reverse().find((v) => v.state !== "none")!;
    const lastWord = last.state === "yes" ? "to end the war" : "against ending the war";
    sentence = `Voted to end the war on ${yes} of ${cast} votes but switched back and forth, most recently voting ${lastWord}${last.fullDate ? ` on ${monthDay(last.fullDate)}` : ""}.`;
  }

  return { kind, votes: recVotes, yes, cast, firstYesIndex, sentence };
}

// "Passed Senate (50-47), May 19, 2026 | ..." -> "Passed 50-47" for the given chamber
export function warPowersChamberResult(tallies: string, chamber: "HOUSE" | "SENATE"): string {
  const segs = (tallies || "").split("|").map((s) => s.trim()).filter(Boolean);
  const wantHouse = chamber === "HOUSE";
  const seg =
    segs.find((s) => (wantHouse ? /\bHouse\b/i.test(s) : /\bSenate\b/i.test(s))) ??
    segs.find((s) => !/\b(House|Senate)\b/i.test(s));
  if (!seg) return "";
  const m = seg.match(/^(.*?)\s*\((\d+\s*-\s*\d+)[^)]*\)/);
  if (!m) return "";
  const word = m[1].replace(/\b(House|Senate)\b/gi, "").replace(/\s+/g, " ").trim();
  return `${word} ${m[2].replace(/\s+/g, "")}`.trim();
}
