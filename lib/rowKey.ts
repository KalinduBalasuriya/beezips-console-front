/**
 * Stable React keys for the editable rows of a form (flavors, materials,
 * payments, …).
 *
 * New rows are added at the top of their list, next to the Add button, so a
 * row's index changes every time one is added. Keying by index would make
 * React hand one row's DOM (focus, the open select) to its neighbour; each
 * row carries its own key instead. The key is not part of the form's values:
 * the zod schemas strip it before anything is sent.
 */

let last = 0;

/** A key no other row has had in this session. */
export const newRowKey = (): number => ++last;

/** A form row with its React key. */
export type Keyed<T> = T & { key: number };

/** Puts a new row first, where the Add button is. */
export const prependRow = <T>(rows: T[], row: T): T[] => [row, ...rows];
