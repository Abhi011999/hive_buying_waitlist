import { NextRequest, NextResponse } from "next/server";
import { createClient, getSessionUser } from "@/lib/supabase/server";
export async function POST(request: NextRequest) {
  if (!(await getSessionUser()))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { productId, buyingTimeline, city, country } = await request
    .json()
    .catch(() => ({}));
  if (
    typeof productId !== "string" ||
    !["immediately", "1_2_weeks", "after_month"].includes(buyingTimeline) ||
    typeof city !== "string" ||
    city.length > 100 ||
    typeof country !== "string" ||
    !/^[A-Z]{2}$/.test(country)
  )
    return NextResponse.json(
      { error: "Select a valid product, timeline and country" },
      { status: 400 },
    );
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("hive_join_group", {
    pid: productId,
    timing: buyingTimeline,
    place: city,
    nation: country,
  });
  if (error) {
    console.error("Join group:", error.message);
    return NextResponse.json(
      { error: "Could not join group" },
      { status: 500 },
    );
  }
  return NextResponse.json({ success: true, groupId: data });
}
export async function DELETE(request: NextRequest) {
  if (!(await getSessionUser()))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { productId } = await request.json().catch(() => ({}));
  if (typeof productId !== "string")
    return NextResponse.json({ error: "Product required" }, { status: 400 });
  const supabase = await createClient();
  const { error } = await supabase.rpc("hive_leave_group", { pid: productId });
  if (error)
    return NextResponse.json(
      { error: "Could not leave group" },
      { status: 500 },
    );
  return NextResponse.json({ success: true });
}
