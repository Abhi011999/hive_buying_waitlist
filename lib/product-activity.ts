"use client";

import { createClient } from "@/lib/supabase/client";

export function recordProductActivity(
  productId: string,
  action: "product_view" | "join_opened" | "timeline_selected",
  detail = "",
) {
  // Activity recording must never delay a buyer's navigation or group action.
  void createClient()
    .rpc("hive_record_product_activity", {
      pid: productId,
      event_action: action,
      event_detail: detail,
    })
    .then(
      () => {},
      () => {},
    );
}
