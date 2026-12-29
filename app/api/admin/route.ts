import { NextRequest, NextResponse } from "next/server";
import { createClient, getSessionUser } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/admin";
async function admin() {
  const user = await getSessionUser();
  if (!user?.email_confirmed_at || !isAdminEmail(user.email)) return null;
  return createClient();
}
export async function GET(request: NextRequest) {
  const supabase = await admin();
  if (!supabase)
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const search = request.nextUrl.searchParams;
  const gid = search.get("group");
  const { data, error } = search.has("catalogue")
    ? await supabase.rpc("hive_admin_catalogue")
    : search.has("members") && gid
      ? await supabase.rpc("hive_admin_group_members", { gid })
      : gid
        ? await supabase.rpc("hive_admin_messages", {
            gid,
            before_time: search.get("before"),
            before_id: search.get("beforeId"),
          })
        : await supabase.rpc("hive_admin_snapshot", {
            days: Math.min(365, Math.max(1, Number(search.get("days")) || 30)),
          });
  if (error) {
    console.error("Admin dashboard:", error.message);
    return NextResponse.json(
      { error: "Unable to load admin data" },
      { status: 500 },
    );
  }
  return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
export async function POST(request: NextRequest) {
  const supabase = await admin();
  if (!supabase)
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  let result;
  if (body.action === "removeMessage" && typeof body.id === "string")
    result = await supabase.rpc("hive_admin_remove_message", { mid: body.id });
  else if (
    body.action === "status" &&
    typeof body.id === "string" &&
    ["open", "coordinating", "completed", "cancelled"].includes(body.status)
  )
    result = await supabase.rpc("hive_admin_group_status", {
      gid: body.id,
      new_status: body.status,
    });
  else if (
    body.action === "saveProduct" &&
    body.product &&
    typeof body.product === "object"
  )
    result = await supabase.rpc("hive_admin_save_product", {
      payload: body.product,
    });
  else return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  if (result.error)
    return NextResponse.json({ error: "Action failed" }, { status: 500 });
  return NextResponse.json({ success: true });
}
