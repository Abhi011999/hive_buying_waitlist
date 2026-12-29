import { NextRequest, NextResponse } from "next/server";
import { createClient, getSessionUser } from "@/lib/supabase/server";
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ productId: string }> },
) {
  if (!(await getSessionUser()))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { productId } = await params;
  const supabase = await createClient();
  const { error } = await supabase.rpc("hive_mark_read", {
    pid: productId,
    mark_status: request.nextUrl.searchParams.get("status") === "true",
  });
  return error
    ? NextResponse.json({ error: "Unable to mark as read" }, { status: 500 })
    : NextResponse.json({ success: true });
}
