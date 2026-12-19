"use client";
// One grouped record for all of a member's consolidated Iran war powers votes:
// a label for the shape of the record, a timeline of every vote, and an
// expandable list. Replaces the near-identical per-resolution rows.

import { useState } from "react";
import type { Meta, Row } from "@/lib/types";
import {
  WAR_POWERS_RECORD_COLORS,
  WAR_POWERS_RECORD_LABELS,
  warPowersChamberResult,
  warPowersRecord,
  type WarPowersVote,
  type WarPowersRecordVote,
} from "@/lib/warPowers";

const YES = "#0A6F7A";
const NO = "#A96A63";

function voteLabel(member: Row, v: WarPowersRecordVote): string {
  const rec = member as Record<string, unknown>;
  if (v.state === "yes") return "Yes, end the war";
  if (v.state === "no") return "No";
  if (Number(rec[`${v.col}_not_in_office`] ?? 0) === 1) return "Not in office";
  if (Number(rec[`${v.col}_present`] ?? 0) === 1) return "Present";
  return "Did not vote";
}

function Dot({ state, size, t = (c: string) => c }: { state: WarPowersRecordVote["state"]; size: number; t?: (c: string) => string }) {
  if (state === "yes") {
    return <span className="inline-block rounded-full flex-none" style={{ width: size, height: size, background: YES }} />;
  }
  if (state === "no") {
    return (
      <span
        className={t("inline-block rounded-full flex-none bg-white dark:bg-slate-800")}
        style={{ width: size, height: size, border: `2px solid ${NO}`, boxSizing: "border-box" }}
      />
    );
  }
  return <span className={t("inline-block flex-none bg-slate-400 dark:bg-slate-500")} style={{ width: size, height: 3 }} />;
}

export function WarPowersRecordCard({
  member,
  votes,
  metaByCol,
  onVoteClick,
  lightOnly = false,
}: {
  member: Row;
  votes: WarPowersVote[];
  metaByCol: Map<string, Meta>;
  onVoteClick?: (col: string) => void;
  lightOnly?: boolean; // for pages that have no dark theme
}) {
  const [expanded, setExpanded] = useState(false);
  const t = (c: string) => (lightOnly ? c.split(/\s+/).filter((x) => !x.startsWith("dark:")).join(" ") : c);
  const record = warPowersRecord(member, votes);
  if (votes.length === 0) return null;

  const chamber = member.chamber === "SENATE" ? "SENATE" : "HOUSE";
  const colors = record.kind ? WAR_POWERS_RECORD_COLORS[record.kind] : null;
  const first = votes[0];
  const last = votes[votes.length - 1];
  const stripLabel = record.votes.map((v) => `${v.fullDate || v.col}: ${voteLabel(member, v)}`).join("; ");

  return (
    <div className="py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <div className={t("text-base font-medium leading-5 text-slate-700 dark:text-slate-200")}>Iran War Powers</div>
        {record.kind && colors && (
          <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ background: colors.bg, color: colors.fg }}>
            {WAR_POWERS_RECORD_LABELS[record.kind]}
          </span>
        )}
        <span className={t("text-xs text-slate-600 dark:text-slate-400")}>
          {record.cast > 0
            ? `${record.yes} of ${record.cast} votes to end the war`
            : "No war powers votes cast"}
        </span>
      </div>

      {record.sentence && (
        <p className={t("text-xs text-slate-600 dark:text-slate-300 font-light mt-1.5")}>{record.sentence}</p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        <div role="img" aria-label={stripLabel} className="flex items-center gap-1.5 flex-wrap">
          {record.votes.map((v) => (
            <span key={v.col} title={`${v.fullDate} · ${metaByCol.get(v.col)?.bill_number ?? ""} · ${voteLabel(member, v)}`} className="inline-flex items-center">
              <Dot state={v.state} size={16} t={t} />
            </span>
          ))}
        </div>
        <span className={t("text-[11px] text-slate-500 dark:text-slate-400")}>
          {votes.length > 1 ? `${monthShort(first.fullDate)} – ${monthShort(last.fullDate)}` : monthShort(first.fullDate)}
        </span>
      </div>

      <div className={t("flex flex-wrap gap-x-4 gap-y-1 mt-2 text-[11px] text-slate-600 dark:text-slate-400")}>
        <span className="inline-flex items-center gap-1.5"><Dot state="yes" size={10} t={t} />Voted to end the war</span>
        <span className="inline-flex items-center gap-1.5"><Dot state="no" size={10} t={t} />Voted against</span>
        <span className="inline-flex items-center gap-1.5"><Dot state="none" size={10} t={t} />Absent, present or not in office</span>
      </div>

      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        aria-expanded={expanded}
        className={t("mt-2 text-xs font-medium text-[#30558C] dark:text-[#8FB2E6] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#30558C] rounded")}
      >
        {expanded ? "Hide the votes" : `Show all ${votes.length} votes`}
      </button>

      {expanded && (
        <div className={t("mt-2 divide-y divide-[#E7ECF2] dark:divide-white/10 border-t border-[#E7ECF2] dark:border-white/10")}>
          {record.votes.map((v, i) => {
            const meta = metaByCol.get(v.col);
            const tallies = String(meta?.vote_tallies ?? "");
            const bothChambers = /Passed House/i.test(tallies) && /Passed Senate/i.test(tallies);
            const note = i === 0 ? "first vote" : bothChambers ? "passed both chambers" : "";
            const label = voteLabel(member, v);
            const tone =
              v.state === "yes" ? "text-[#0A6F7A] dark:text-[#6CC4CB]"
              : v.state === "no" ? "text-[#8E5852] dark:text-[#D9A39C]"
              : "text-slate-500 dark:text-slate-400";
            const suffix = String(meta?.short_title ?? "").match(/\(([^)]*)\)$/)?.[0] ?? "";
            const showSuffix = suffix && !/preferred/i.test(suffix);
            return (
              <button
                type="button"
                key={v.col}
                onClick={() => onVoteClick?.(v.col)}
                className={t("w-full text-left grid grid-cols-[5.75rem_1fr_auto] items-baseline gap-x-3 py-1.5 text-xs hover:bg-slate-50 dark:hover:bg-white/5 rounded")}
              >
                <span className={t("text-slate-500 dark:text-slate-400 whitespace-nowrap")}>{monthShort(v.fullDate)}</span>
                <span className={t("text-slate-700 dark:text-slate-200")}>
                  <span className="font-medium">{meta?.bill_number ?? v.col}</span>
                  {showSuffix && <span className={t("text-slate-500 dark:text-slate-400")}> {suffix}</span>}
                  {note && <span className={t("text-slate-500 dark:text-slate-400")}> · {note}</span>}
                  <span className={t("block text-slate-500 dark:text-slate-400")}>{warPowersChamberResult(tallies, chamber)}</span>
                </span>
                <span className={t(`font-medium text-right ${tone}`)}>
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// "June 3, 2026" -> "Jun 3, 2026"
function monthShort(fullDate: string): string {
  return fullDate.replace(/^([A-Z][a-z]{2})[a-z]*/, "$1");
}
