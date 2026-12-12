import type { PulpExtractionOutput } from "./schemas";
import type { CreatePulpExtractionRequest } from "./api/types";

/** Maps a validated pulp extraction form onto the body of POST /pulp-extractions. */
export function toCreatePulpExtractionRequest(
  extraction: PulpExtractionOutput,
): CreatePulpExtractionRequest {
  return {
    extractionDate: extraction.date,
    rawFruitMaterialId: extraction.rawMaterialId,
    rawFruitKg: extraction.rawFruitKg,
    pulpKg: extraction.pulpKg,
    /* blank or whitespace-only is sent as null */
    notes: extraction.notes?.trim() || null,
  };
}
