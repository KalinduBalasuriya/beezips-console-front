import { accountBalanceLabel } from "../../lib/distributor";
import { C } from "../../lib/theme";

/**
 * Where an account stands, as a coloured pill: Due, Excess or Settled.
 *
 * Takes the API's sign — positive is owed to us. `BalancePill` is its
 * counterpart for pages still built on the local ledger, whose sign is the
 * opposite.
 */
export default function AccountBadge({
  balance,
  className = "",
}: {
  balance: number;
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
      className={`inline-block rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${className}`}
      style={tone}
    >
      {accountBalanceLabel(balance)}
    </span>
  );
}
