import type { FixedAssetOutput } from "./schemas";
import type { CreateFixedAssetRequest } from "./api/types";
import { API_PAYMENT_METHOD } from "./expense";

/** Maps a validated machinery & equipment form onto the body of POST /fixed-assets. */
export function toCreateFixedAssetRequest(asset: FixedAssetOutput): CreateFixedAssetRequest {
  return {
    name: asset.name,
    purchaseDate: asset.date,
    cost: asset.cost,
    usefulLifeMonths: asset.usefulLifeMonths,
    paymentMethod: API_PAYMENT_METHOD[asset.method],
    /* text fields are already trimmed by the schema; blank is sent as null */
    paymentReference: asset.reference || null,
    supplierName: asset.supplierName || null,
    notes: asset.notes || null,
  };
}
