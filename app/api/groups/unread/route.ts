import { NextResponse } from "next/server";
import { createClient, getSessionUser } from "@/lib/supabase/server";
export async function GET() {
  if (!(await getSessionUser()))
    return NextResponse.json({ unreadCounts: {}, totalUnread: 0 });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("hive_unread");
  if (error)
    return NextResponse.json(
      { error: "Unable to load unread counts" },
      { status: 500 },
    );
  const unreadCounts = (data || {}) as Record<string, number>;
  return NextResponse.json({
    unreadCounts,
    totalUnread: Object.values(unreadCounts).reduce(
      (sum, n) => sum + Number(n),
      0,
    ),
  });
}
