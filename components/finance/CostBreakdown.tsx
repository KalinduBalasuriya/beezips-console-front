"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { ChevronDown } from "lucide-react";
import { PieChart, Pie, Sector, Tooltip } from "recharts";
import type { PieSectorShapeProps } from "recharts";
import type { CostGroupDto, MonthlyCostReportDto } from "../../lib/api/types";
import { money } from "../../lib/format";
import { C, FONT_BODY, FONT_HEAD, FONT_MONO } from "../../lib/theme";

/**
 * Categorical slots, in their fixed order. The order is what keeps
 * neighbouring slices apart for colour-blind readers, so it is never shuffled
 * or cycled. The first three — used by the three groups the API reports
 * today — clear every colour-vision and normal-vision check against each
 * other on the white card; their contrast against white is low, which is why
 * every slice is also named, with its figures, in the legend beside it.
 */
const SLOTS = [
  "#257de0", // blue
  "#f47230", // orange
  "#00b894", // aqua
  "#f2a600", // yellow
  "#ee7fac", // magenta
  "#008a17", // green
  "#6a4ce2", // violet
  "#ec4647", // red
] as const;

/** Colour follows the group, never its rank: a month with no depreciation
 *  must not repaint expenses. Groups the API adds later take the next slots. */
const GROUP_SLOT: Record<string, number> = {
  "Materials used": 0,
  Expenses: 1,
  Depreciation: 2,
};

interface Slice extends CostGroupDto {
  color: string;
}

/** Largest first, each with its colour. More groups than slots fold the
 *  smallest into "Other" rather than inventing a ninth colour. */
function toSlices(groups: CostGroupDto[]): Slice[] {
  const sorted = [...groups]
    .filter((g) => g.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .map((g) => ({ ...g, lines: [...g.lines].sort((a, b) => b.amount - a.amount) }));

  const kept =
    sorted.length > SLOTS.length
      ? [
          ...sorted.slice(0, SLOTS.length - 1),
          sorted.slice(SLOTS.length - 1).reduce<CostGroupDto>(
            (other, g) => ({
              ...other,
              amount: other.amount + g.amount,
              percentage: other.percentage + g.percentage,
              lines: [...other.lines, ...g.lines],
            }),
            { name: "Other", amount: 0, percentage: 0, lines: [] },
          ),
        ]
      : sorted;

  const taken = new Set(kept.map((g) => GROUP_SLOT[g.name]).filter((s) => s !== undefined));
  const free = SLOTS.map((_, i) => i).filter((i) => !taken.has(i));
  return kept.map((g) => ({
    ...g,
    color: SLOTS[GROUP_SLOT[g.name] ?? free.shift() ?? SLOTS.length - 1],
  }));
}

/** Tailwind's `md` breakpoint: below it is the mobile layout. */
const DESKTOP_QUERY = "(min-width: 768px)";

function subscribeToViewport(onChange: () => void) {
  const query = window.matchMedia(DESKTOP_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Whether the viewport is at desktop width. False on the server, so the
 *  first render matches; corrected as soon as the page hydrates. */
function useIsDesktop(): boolean {
  return useSyncExternalStore(
    subscribeToViewport,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false,
  );
}

const pct = (n: number) => `${n.toFixed(1)}%`;

/** One cost line: name, then amount and share of the month's total. */
function LineRow({ name, amount, percentage }: { name: string; amount: number; percentage: number }) {
  return (
    <li className="flex items-baseline justify-between gap-3 py-1">
      <span className="text-xs truncate" style={{ color: C.ink700 }}>
        {name}
      </span>
      <span className="text-xs shrink-0 whitespace-nowrap" style={{ fontFamily: FONT_MONO, color: C.ink600 }}>
        {money(amount)}
        <span className="inline-block w-14 text-right" style={{ color: C.ink400 }}>
          {pct(percentage)}
        </span>
      </span>
    </li>
  );
}

/** Hover card for a slice: the group's total, then every cost inside it. */
function SliceTooltip({ active, payload }: { active?: boolean; payload?: { payload: Slice }[] }) {
  const slice = active ? payload?.[0]?.payload : undefined;
  if (!slice) return null;
  return (
    <div
      className="rounded-lg px-3 py-2.5 w-64 shadow-lg"
      style={{ background: C.card, border: `1px solid ${C.line}`, fontFamily: FONT_BODY }}
    >
      <p className="flex items-center gap-2 text-[13px] font-semibold" style={{ color: C.ink900 }}>
        <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ background: slice.color }} aria-hidden />
        <span className="truncate">{slice.name}</span>
      </p>
      <p className="text-xs mt-0.5 mb-1.5" style={{ fontFamily: FONT_MONO, color: C.ink600 }}>
        {money(slice.amount)} · {pct(slice.percentage)} of total
      </p>
      <ul style={{ borderTop: `1px solid ${C.line}` }} className="pt-1">
        {slice.lines.map((l) => (
          <LineRow key={l.name} {...l} />
        ))}
      </ul>
    </div>
  );
}

interface CostBreakdownProps {
  report: MonthlyCostReportDto;
}

/**
 * Where the month's money went: a donut of the cost groups, with a legend
 * that carries every name and figure. On desktop, hovering a slice lists its
 * costs in a tooltip. Clicking or tapping a slice or legend row opens them
 * under the row — the only way in on mobile, where the tooltip is left out
 * because it would cover the legend on a narrow screen.
 */
export default function CostBreakdown({ report }: CostBreakdownProps) {
  const slices = useMemo(() => toSlices(report.groups), [report.groups]);
  const isDesktop = useIsDesktop();
  const [hovered, setHovered] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const toggle = (name: string) => setOpen((o) => (o === name ? null : name));

  /* the slice and its legend row light up together; the rest step back */
  const focus = hovered ?? open;

  const renderSlice = (props: PieSectorShapeProps) => {
    const slice = props.payload as Slice;
    return (
      <Sector
        {...props}
        fill={slice.color}
        fillOpacity={focus && focus !== slice.name ? 0.35 : 1}
        outerRadius={focus === slice.name ? props.outerRadius + 4 : props.outerRadius}
        style={{ cursor: "pointer", transition: "fill-opacity 120ms" }}
      />
    );
  };

  return (
    <div className="@container">
      <div className="flex flex-col items-center gap-4 @md:flex-row @md:items-start @md:gap-6">
        {/* ---------- the donut ---------- */}
        <div
          className="relative shrink-0"
          role="img"
          aria-label={`Total cost ${money(report.totalCost)}: ${slices
            .map((s) => `${s.name} ${money(s.amount)}, ${pct(s.percentage)}`)
            .join("; ")}`}
        >
          <PieChart width={208} height={208} accessibilityLayer={false}>
            <Pie
              data={slices}
              dataKey="amount"
              nameKey="name"
              innerRadius={64}
              outerRadius={96}
              /* a 2px card-coloured seam between neighbouring slices */
              stroke={C.card}
              strokeWidth={2}
              cornerRadius={4}
              startAngle={90}
              endAngle={-270}
              isAnimationActive={false}
              shape={renderSlice}
              onMouseEnter={(_, index) => setHovered(slices[index]?.name ?? null)}
              onMouseLeave={() => setHovered(null)}
              onClick={(_, index) => slices[index] && toggle(slices[index].name)}
            />
            {isDesktop && (
              <Tooltip
                content={<SliceTooltip />}
                isAnimationActive={false}
                wrapperStyle={{ zIndex: 20, outline: "none" }}
                allowEscapeViewBox={{ x: true, y: true }}
              />
            )}
          </PieChart>
          {/* the whole, in the hole */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center" aria-hidden>
            <span className="text-[10px] uppercase tracking-wide" style={{ fontFamily: FONT_BODY, color: C.ink400 }}>
              Total cost
            </span>
            <span className="text-[15px] font-semibold mt-0.5" style={{ fontFamily: FONT_HEAD, color: C.ink900 }}>
              {money(report.totalCost)}
            </span>
          </div>
        </div>

        {/* ---------- legend: names, figures and the drill-down ---------- */}
        <ul className="w-full min-w-0 flex-1 space-y-1.5">
          {slices.map((s) => {
            const expanded = open === s.name;
            const panelId = `cost-group-${s.name.replace(/\W+/g, "-")}`;
            return (
              <li
                key={s.name}
                className="rounded-lg"
                style={{
                  border: `1px solid ${focus === s.name ? C.ink200 : C.line}`,
                  background: focus === s.name ? C.surface : C.card,
                }}
                onMouseEnter={() => setHovered(s.name)}
                onMouseLeave={() => setHovered(null)}
              >
                <button
                  type="button"
                  onClick={() => toggle(s.name)}
                  aria-expanded={expanded}
                  aria-controls={panelId}
                  className="w-full flex items-center gap-2.5 px-3 min-h-11 text-left"
                  style={{ fontFamily: FONT_BODY }}
                >
                  <span className="h-3 w-3 rounded-sm shrink-0" style={{ background: s.color }} aria-hidden />
                  <span className="flex-1 min-w-0 truncate text-[13px] font-medium" style={{ color: C.ink900 }}>
                    {s.name}
                  </span>
                  <span className="shrink-0 text-right leading-tight">
                    <span className="block text-[13px] font-semibold" style={{ fontFamily: FONT_MONO, color: C.ink900 }}>
                      {money(s.amount)}
                    </span>
                    <span className="block text-[11px]" style={{ fontFamily: FONT_MONO, color: C.ink400 }}>
                      {pct(s.percentage)}
                    </span>
                  </span>
                  <ChevronDown
                    size={15}
                    color={C.ink400}
                    aria-hidden
                    className="shrink-0 transition-transform"
                    style={{ transform: expanded ? "rotate(180deg)" : undefined }}
                  />
                </button>
                {expanded && (
                  <ul
                    id={panelId}
                    className="mx-3 mb-2 pt-1"
                    style={{ borderTop: `1px solid ${C.line}`, fontFamily: FONT_BODY }}
                  >
                    {s.lines.map((l) => (
                      <LineRow key={l.name} {...l} />
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
          <li className="text-[11px] pt-0.5" style={{ fontFamily: FONT_BODY, color: C.ink400 }}>
            Percentages are shares of the month&apos;s total cost. Tap a group to see its costs.
          </li>
        </ul>
      </div>
    </div>
  );
}
