"use client";

import { formatMhz } from "@/lib/format-mhz";
import * as React from "react";
import { useTranslations } from "next-intl";

import { Link2 } from "lucide-react";

import {
  CallsignText,
  DistanceText,
  FavoriteButton,
  ModeBadges,
  StatusCell,
  fmtOffset,
  getAllFrequencyPairs,
  getOffsetMHz,
  getOwnerShortName,
} from "@/components/repeater/RepeaterCells";
import { linksOf } from "@/lib/links";
import type { UserLocation } from "@/contexts/UserLocationContext";
import { calculateDistance } from "@/lib/geolocation";
import { cn } from "@/lib/utils";
import type { Repeater } from "@/app/columns";

/**
 * Mobile surface for the repeater list (spec item 1).
 *
 * Below md the table is gone entirely and this list takes its place. DataTable
 * hands over the CURRENT PAGE's rows, already filtered, sorted and paginated,
 * so both surfaces answer to the same toolbar.
 *
 * The list is one surface with divided rows. Below md the page drops the
 * enclosing Card's chrome, so this is never a card inside a card.
 *
 * Semantics mirror the table's: a real list of list items, one named card each,
 * with every datum left in the accessibility tree. The card carries NO
 * role="button" - that role makes its children presentational, which would hide
 * the frequencies, the tone, the status and the favourite heart from a screen
 * reader on the only breakpoint where this surface exists.
 */

/** A click or keypress that landed on a control nested inside a card. */
function isInteractiveTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.closest !== "function") return false;
  return !!el.closest(
    'button, a, input, select, textarea, [role="menuitem"], [role="checkbox"], [role="combobox"]',
  );
}

export interface RepeaterCardListProps {
  /** Already filtered, sorted and paginated by DataTable. Render in order. */
  repeaters: Repeater[];
  userLocation?: UserLocation | null;
  /** Opens the details drawer. Same callback DataTable receives as onRowClick. */
  onSelect: (repeater: Repeater) => void;
  onFavoriteToggle?: (callsign: string, next: boolean) => void;
  /** Rendered in place of the list when repeaters.length === 0. */
  emptyState?: React.ReactNode;
  className?: string;
}

export function RepeaterCardList({
  repeaters,
  userLocation,
  onSelect,
  onFavoriteToggle,
  emptyState,
  className,
}: RepeaterCardListProps): React.ReactElement {
  const t = useTranslations("table.card");

  if (repeaters.length === 0) {
    return <div className={className}>{emptyState ?? null}</div>;
  }

  return (
    // One grouped surface with hairline dividers rather than a stack of cards:
    // twice the rows per screen, and a single elevation instead of twenty.
    // role="list" is redundant in the markup but not in Safari: Tailwind's
    // preflight sets list-style:none, which drops list semantics in WebKit -
    // exactly the browser this mobile-only surface runs in most.
    <ul
      role="list"
      aria-label={t("listLabel")}
      className={cn(
        "divide-y divide-border overflow-hidden rounded-xl border border-border bg-card",
        "shadow-[0_1px_2px_oklch(0.20_0.012_250/0.06),0_4px_12px_oklch(0.20_0.012_250/0.04)]",
        className,
      )}
    >
      {repeaters.map((repeater) => (
        <li key={repeater.callsign}>
          <RepeaterCard
            repeater={repeater}
            userLocation={userLocation}
            onSelect={onSelect}
            onFavoriteToggle={onFavoriteToggle}
          />
        </li>
      ))}
    </ul>
  );
}

export default RepeaterCardList;

/* Internal, exported only for tests: */
export interface RepeaterCardProps {
  repeater: Repeater;
  userLocation?: UserLocation | null;
  onSelect: (repeater: Repeater) => void;
  onFavoriteToggle?: (callsign: string, next: boolean) => void;
}

/**
 * Two lines, two columns. Identity and "can I use it" on the left, the numbers
 * you program right-aligned on the right, the way a banking app lists a payee
 * and an amount: callsigns scan down the left edge, frequencies down the right.
 * About 63px a row, roughly 13 per phone screen.
 *
 * Costs: no visible "MHz" or "Tom" label (the order output / shift / tone carries
 * the meaning, as it does when operators say it aloud; screen readers still get
 * both), and extra frequency pairs collapse to a "+N" that the drawer expands.
 */
export function RepeaterCard({
  repeater,
  userLocation,
  onSelect,
  onFavoriteToggle,
}: RepeaterCardProps): React.ReactElement {
  const t = useTranslations("table.card");
  const tf = useTranslations("table.frequencies");

  // The row is named by its callsign and described by the action, so the
  // content underneath stays readable instead of being replaced by a label.
  const baseId = React.useId();
  const callsignId = `${baseId}-callsign`;
  const actionId = `${baseId}-action`;

  const pairs = getAllFrequencyPairs(repeater);
  const primary = pairs[0];
  const extras = pairs.slice(1);
  const offset = primary ? getOffsetMHz(primary) : null;
  const links = linksOf(repeater);
  // Same precedence as the table's owner cell: the association's abbreviation,
  // else the shortened owner name. Plain text: the row itself is the tap target.
  const owner =
    repeater.association?.abbreviation ||
    (repeater.owner ? getOwnerShortName(repeater.owner) : "");
  const distanceKm = userLocation
    ? calculateDistance(
        userLocation.latitude,
        userLocation.longitude,
        repeater.latitude,
        repeater.longitude,
      )
    : null;

  const handleActivate = (e: React.SyntheticEvent) => {
    // The favourite heart and any other nested control own their own activation.
    if (isInteractiveTarget(e.target)) return;
    onSelect(repeater);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    if (isInteractiveTarget(e.target)) return;
    // Space would otherwise scroll the page.
    e.preventDefault();
    handleActivate(e);
  };

  return (
    <article
      tabIndex={0}
      aria-labelledby={callsignId}
      aria-describedby={actionId}
      onClick={handleActivate}
      onKeyDown={handleKeyDown}
      className={cn(
        "relative flex cursor-pointer gap-2 py-2 pl-4 pr-12",
        "active:bg-accent/60 hover:bg-accent/40",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-azulejo-500",
        "transition-colors duration-150 ease-out motion-reduce:transition-none",
      )}
    >
      {/* Left column: who it is, and whether it works */}
      <div className="min-w-0 flex-1">
        <div className="flex min-h-6 flex-wrap items-center gap-x-1.5 gap-y-1">
          <span id={callsignId}>
            <CallsignText callsign={repeater.callsign} className="text-base font-semibold" />
          </span>
          <ModeBadges repeater={repeater} showLinks={false} />
          {links.length > 0 && (
            <span className="inline-flex shrink-0 items-center gap-0.5 text-xs text-muted-foreground">
              <Link2 className="size-3" aria-hidden />
              <span aria-hidden className="tabular-nums">{links.length}</span>
              <span className="sr-only">{t("links", { count: links.length })}</span>
            </span>
          )}
        </div>
        {/* One fixed-height line that wraps and clips: whatever does not fit whole
            (the owner first, then the distance) drops out instead of truncating
            to "AR…". Both stay in the DOM for screen readers and in the drawer. */}
        <div className="mt-0.5 flex h-5 flex-wrap items-center gap-x-1 overflow-hidden text-xs text-muted-foreground">
          <span className="flex h-5 shrink-0 items-center">
            <StatusCell repeater={repeater} labelMode="always" />
          </span>
          {distanceKm !== null && (
            <span className="flex h-5 shrink-0 items-center gap-x-1">
              <span aria-hidden>·</span>
              <DistanceText km={distanceKm} className="text-foreground" />
            </span>
          )}
          {owner && (
            <span className="flex h-5 shrink-0 items-center gap-x-1">
              <span aria-hidden>·</span>
              {owner}
            </span>
          )}
        </div>
      </div>

      {/* Right column: what to program */}
      {primary && (
        <div className="shrink-0 text-right">
          <p className="flex min-h-6 items-center justify-end">
            <span className="font-mono text-base font-medium tabular-nums">
              <span className="sr-only">{t("rxLabel")} </span>
              {formatMhz(primary.outputFrequency)}
              <span className="sr-only"> MHz</span>
            </span>
          </p>
          <p className="mt-0.5 flex min-h-5 items-center justify-end gap-x-2 text-[13px]">
            {offset === 0 ? (
              <span className="font-sans text-xs text-muted-foreground">{tf("simplex")}</span>
            ) : offset !== null ? (
              <span className="font-mono tabular-nums">
                <span className="sr-only">{t("offsetLabel")} </span>
                {fmtOffset(offset)}
              </span>
            ) : null}
            {primary.tone ? (
              <span className="font-mono tabular-nums">
                <span className="sr-only">{t("tone")} </span>
                {primary.tone.toFixed(1)}
              </span>
            ) : null}
            {/* Last in reading order (after the primary pair), first on the line. */}
            {extras.length > 0 && (
              <>
                <span
                  aria-hidden
                  className="order-first rounded-full border border-border px-1.5 font-mono text-[11px] leading-[18px] tabular-nums text-muted-foreground"
                >
                  {tf("more", { count: extras.length })}
                </span>
                <span className="sr-only">
                  {tf("moreLabel", { count: extras.length })}:{" "}
                  {extras
                    .map((p) =>
                      tf("pair", {
                        output: formatMhz(p.outputFrequency),
                        input: formatMhz(p.inputFrequency),
                      }),
                    )
                    .join(", ")}
                  .{" "}
                </span>
              </>
            )}
          </p>
        </div>
      )}

      {/* 44px target, vertically centred on the row. */}
      <FavoriteButton
        callsign={repeater.callsign}
        onToggle={onFavoriteToggle}
        className="absolute right-0.5 top-1/2 h-11 w-11 -translate-y-1/2"
      />

      {/* What activating the row does. Read as its description on focus, and
          last in reading order so the data comes first. */}
      <span id={actionId} className="sr-only">
        {t("open", { callsign: repeater.callsign })}
      </span>
    </article>
  );
}
