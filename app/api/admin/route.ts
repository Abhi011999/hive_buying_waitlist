import { revalidateTag, revalidatePath } from "next/cache";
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
  if (search.has("locations")) {
    const ids = search.getAll("id");
    if (ids.length > 50 || ids.some((id) => !/^[a-f0-9-]{36}$/i.test(id)))
      return NextResponse.json({ error: "Invalid accounts" }, { status: 400 });
    const { data, error } = await supabase
      .from("hive_recent_locations")
      .select("user_id,city,region,country,seen")
      .in("user_id", ids);
    if (error)
      return NextResponse.json(
        { error: "Locations unavailable" },
        { status: 503 },
      );
    return NextResponse.json(
      Object.fromEntries(data.map((row) => [row.user_id, row])),
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }
  const gid = search.get("group");
  const since = search.get("since") || null;
  const until = search.get("until") || null;
  if (
    [since, until].some((value) => value && !Number.isFinite(Date.parse(value)))
  )
    return NextResponse.json(
      { error: "Invalid reporting window" },
      { status: 400 },
    );
  const paging = {
    search_text: (search.get("q") || "").slice(0, 200),
    page_offset: Math.max(
      0,
      Math.min(1000000, Math.floor(Number(search.get("offset")) || 0)),
    ),
    since_time: since,
    until_time: until,
  };
  const { data, error } = search.has("memberships")
    ? await supabase.rpc("hive_admin_memberships", {
        ...paging,
        current_only: search.get("mode") === "current",
        purchase_timeline: (search.get("timeline") || "").slice(0, 50),
        category_name: (search.get("category") || "").slice(0, 100),
      })
    : search.has("users")
      ? await supabase.rpc("hive_admin_filtered_users", {
          ...paging,
          country_code: (search.get("country") || "").slice(0, 20),
        })
      : search.has("user")
        ? await supabase.rpc("hive_admin_user_activity", {
            uid: search.get("user"),
          })
        : search.has("catalogue")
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
                  days: Math.min(
                    365,
                    Math.max(1, Math.floor(Number(search.get("days")) || 30)),
                  ),
                });
  if (error) {
    console.error("Admin dashboard:", error.message);
    return NextResponse.json(
      { error: "Unable to load admin data" },
      { status: 500 },
    );
  }
  return NextResponse.json(data, {
    headers: { "Cache-Control": "private, no-store" },
  });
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
    body.action === "sendMessage" &&
    typeof body.id === "string" &&
    typeof body.content === "string" &&
    body.content.trim().length > 0 &&
    body.content.trim().length <= 1000
  )
    result = await supabase.rpc("hive_admin_send_message", {
      gid: body.id,
      message_text: body.content.trim(),
    });
  else if (
    body.action === "status" &&
    typeof body.id === "string" &&
    typeof body.expected === "string" &&
    ["open", "coordinating", "completed", "cancelled"].includes(body.status)
  )
    result = await supabase.rpc("hive_confirm_status", {
      gid: body.id,
      expected: body.expected,
      next_status: body.status,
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
  if (result.error?.code === "PT409")
    return NextResponse.json(
      {
        error:
          body.action === "sendMessage"
            ? "This discussion is closed. Refresh the group."
            : "Group status changed. Review the current status.",
      },
      { status: 409 },
    );
  if (result.error)
    return NextResponse.json({ error: "Action failed" }, { status: 500 });
  if (body.action === "saveProduct") {
    revalidateTag("catalogue", { expire: 0 });
    revalidatePath("/sitemap.xml");
  }
  return NextResponse.json({
    success: true,
    status: body.action === "status" ? result.data : undefined,
  });
}
