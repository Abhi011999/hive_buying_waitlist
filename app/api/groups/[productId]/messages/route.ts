import { NextRequest, NextResponse } from "next/server";
import { createClient, getBuyerId } from "@/lib/supabase/server";

type Context = { params: Promise<{ productId: string }> };
export async function GET(request: NextRequest, { params }: Context) {
  const userId = await getBuyerId();
  if (!userId)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { productId } = await params;
  const search = request.nextUrl.searchParams;
  const before = search.get("before");
  const beforeId = search.get("beforeId");
  if (
    (before || beforeId) &&
    (!before ||
      !beforeId ||
      !Number.isFinite(Date.parse(before)) ||
      !/^[a-f0-9-]{36}$/i.test(beforeId))
  )
    return NextResponse.json({ error: "Invalid cursor" }, { status: 400 });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("hive_chat_page", {
    pid: productId,
    before_time: before,
    before_id: beforeId,
  });
  if (error)
    return NextResponse.json(
      { error: "Unable to load messages" },
      { status: 500 },
    );
  if (!data)
    return NextResponse.json({ error: "Membership required" }, { status: 403 });
  return NextResponse.json(
    {
      groupId: data.groupId,
      messages: data.messages.slice(0, 50).reverse(),
      hasMore: data.messages.length > 50,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: NextRequest, { params }: Context) {
  const userId = await getBuyerId();
  if (!userId)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { productId } = await params;
  const body = await request.json().catch(() => null);
  const content = body?.content;
  if (typeof content !== "string" || !content.trim() || content.length > 1000)
    return NextResponse.json(
      { error: "Enter a message of up to 1,000 characters." },
      { status: 400 },
    );
  const supabase = await createClient();
  // RLS checks membership and posting rights. Legacy clients omit the group ID.
  const { data, error } = await supabase
    .from("group_messages")
    .insert({
      product_id: productId,
      group_id: body.groupId || null,
      user_id: userId,
      content: content.trim(),
    })
    .select("id,content,created_at,user_id,product_id,group_id")
    .single();
  if (error)
    return NextResponse.json(
      { error: "Unable to send. Check that the group is open." },
      { status: error.code === "42501" ? 403 : 500 },
    );
  return NextResponse.json({ message: data });
}
