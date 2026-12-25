import Link from "next/link";
import { ChevronRight, FileBarChart, Undo2 } from "lucide-react";
import { ROUTES } from "../../lib/routes";
import { C, FONT_BODY, FONT_HEAD } from "../../lib/theme";
import HexBadge from "../ui/HexBadge";
import PageHeader from "../ui/PageHeader";

const REPORTS = [
  {
    href: ROUTES.reportsReturnedBottles,
    icon: Undo2,
    title: "Returned bottles",
    description: "Expired and unsold bottles returned by distributors",
  },
];

/** The list of reports, one card each. */
export default function ReportsPage() {
  return (
    <div className="px-3 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-7">
      <PageHeader icon={FileBarChart} title="Reports" />
      <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
        {REPORTS.map(({ href, icon, title, description }) => (
          <li key={href}>
            <Link
              href={href}
              className="flex items-center gap-3 rounded-xl p-3 min-h-11 h-full transition-shadow hover:shadow-sm sm:rounded-2xl sm:p-4 sm:min-h-16"
              style={{ background: C.card, border: `1px solid ${C.line}` }}
            >
              <HexBadge icon={icon} className="w-8 h-8 sm:w-9 sm:h-9" />
              <span className="min-w-0 flex-1">
                <span
                  className="block text-[13px] font-semibold leading-tight sm:text-sm"
                  style={{ fontFamily: FONT_HEAD, color: C.ink900 }}
                >
                  {title}
                </span>
                <span className="block text-xs mt-0.5" style={{ fontFamily: FONT_BODY, color: C.ink600 }}>
                  {description}
                </span>
              </span>
              <ChevronRight size={15} color={C.ink400} className="shrink-0" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
