import { C, FONT_BODY, hexClip } from "../../lib/theme";

interface ToastProps {
  message: string;
}

export default function Toast({ message }: ToastProps) {
  if (!message) return null;
  return (
    <div
      /* phone: a full-width bar with snug padding, so a long message reads in
         a line or two instead of swelling a centred pill; sm and up: the pill */
      className="fixed bottom-4 left-4 right-4 rounded-xl px-3.5 py-2 text-[13px] leading-snug font-medium flex items-center gap-2 z-50 sm:bottom-6 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:max-w-[calc(100vw-2rem)] sm:rounded-full sm:px-5 sm:py-3 sm:text-sm sm:leading-normal"
      style={{ background: C.ink900, color: "#fff", fontFamily: FONT_BODY }}
    >
      <span className="shrink-0" style={{ ...hexClip, background: C.brand, width: 8, height: 8 }} />
      {message}
    </div>
  );
}
