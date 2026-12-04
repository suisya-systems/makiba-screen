// structure.js with its reads of a part's rows counted, for
// tests/render.test.js (the bound on the work of one render).
import * as real from "../../makiba-screen/structure.js";

export const reads = { entryRows: 0, itemRows: 0 };
export const { TAG_LOOKS, tagLook, readRow, readLine, readHeading, readTiles, readUpdated, convRow, headingCount } = real;
export function entryRows(...a) {
  reads.entryRows++;
  return real.entryRows(...a);
}
export function itemRows(...a) {
  reads.itemRows++;
  return real.itemRows(...a);
}
