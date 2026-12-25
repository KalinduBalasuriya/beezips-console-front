import { accountBalanceLabel } from "../../lib/distributor";
import { C } from "../../lib/theme";

/**
 * Where an account stands, as a coloured pill: Due, Excess or Settled.
 *
 * Takes the API's sign: positive is owed to us.
 */
export default function AccountBadge({
  balance,
  dense = false,
  className = "",
}: {
  balance: number;
  /** the tighter rendering used inside a list card */
  dense?: boolean;
  className?: string;
}) {
  const tone =
    balance > 0
      ? { background: C.dangerBg, color: C.danger }
      : balance < 0
        ? { background: C.infoBg, color: C.info }
        : { background: C.successBg, color: C.success };
  return (
    <span
      className={`inline-block rounded-full font-semibold whitespace-nowrap shrink-0 ${
        dense ? "px-2 py-0.5 text-[11px]" : "px-3 py-1.5 text-xs"
      } ${className}`}
      style={tone}
    >
      {accountBalanceLabel(balance)}
    </span>
  );
}
