import { StickyNote } from "lucide-react";
import { C, FONT_BODY } from "../../lib/theme";
import HoverBreakdown from "./HoverBreakdown";

interface NotesIconProps {
  notes: string | null;
  /** whose notes they are, for screen readers, e.g. "Silva, 24 Dec" */
  subject: string;
}

/** A record's notes behind a small icon; nothing when there are none. */
export default function NotesIcon({ notes, subject }: NotesIconProps) {
  const text = notes?.trim();
  if (!text) return null;
  return (
    <HoverBreakdown
      trigger={<StickyNote size={14} color={C.ink600} aria-hidden />}
      title="Notes"
      content={
        <p
          className="text-xs max-w-64 whitespace-pre-wrap break-words"
          style={{ fontFamily: FONT_BODY, color: C.ink700 }}
        >
          {text}
        </p>
      }
      ariaLabel={`Show notes for ${subject}`}
      /* 44px to tap on a phone, without making the line any taller */
      triggerClassName="border-b-0! flex items-center justify-center w-11 h-11 -my-3.5! md:w-6 md:h-6 md:-my-1! md:p-0!"
    />
  );
}
