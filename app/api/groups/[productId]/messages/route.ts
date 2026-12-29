import { NextRequest, NextResponse } from "next/server";
import { createClient, getSessionUser } from "@/lib/supabase/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ productId: string }> }
) {
  try {
    const { productId } = await params;
    const user = await getSessionUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const supabase = await createClient();

    const { data: membership } = await supabase.from("group_members").select("group_id").eq("product_id", productId).eq("user_id", user.id).maybeSingle();
    if (!membership?.group_id) return NextResponse.json({ error: "You must be a group member" }, { status: 403 });
    const before = request.nextUrl.searchParams.get("before");
    const beforeId = request.nextUrl.searchParams.get("beforeId");
    let query = supabase.from("group_messages").select("id, content, created_at, user_id").eq("group_id", membership.group_id).is("removed_at", null);
    if (before && beforeId) {
      if (!/^\d{4}-\d{2}-\d{2}T[\d:.]+(?:Z|[+-]\d{2}:\d{2})$/.test(before) || !/^[0-9a-f-]{36}$/i.test(beforeId)) return NextResponse.json({ error: "Invalid cursor" }, { status: 400 });
      query = query.or(`created_at.lt.${before},and(created_at.eq.${before},id.lt.${beforeId})`);
    }
    const { data: page, error } = await query.order("created_at", { ascending: false }).order("id", { ascending: false }).limit(51);
    if (error) return NextResponse.json({ error: "Failed to fetch messages" }, { status: 500 });
    const messages = page.slice(0, 50).reverse();
    const hasMore = page.length > 50;

    // Fetch profiles for message authors
    const userIds = [...new Set(messages?.map((m) => m.user_id) || [])];
    let profilesMap: Record<string, { full_name: string | null; avatar_url: string | null }> = {};
    
    if (userIds.length > 0) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url")
        .in("id", userIds);
      
      profiles?.forEach((p) => {
        profilesMap[p.id] = { full_name: p.full_name, avatar_url: p.avatar_url };
      });

      // For users without profile names, try to get from auth metadata
      for (const userId of userIds) {
        if (!profilesMap[userId]?.full_name) {
          if (userId === user.id) {
            const name = user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split("@")[0];
            const avatar = user.user_metadata?.avatar_url || user.user_metadata?.picture;
            if (name || avatar) {
              profilesMap[userId] = {
                full_name: name || profilesMap[userId]?.full_name || null,
                avatar_url: avatar || profilesMap[userId]?.avatar_url || null,
              };
            }
          }
        }
      }
    }

    // Attach profiles to messages
    const messagesWithProfiles = messages?.map((m) => ({
      ...m,
      profiles: profilesMap[m.user_id] || null,
    }));

    return NextResponse.json({ messages: messagesWithProfiles, hasMore });
  } catch (err) {
    console.error("Fetch messages error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ productId: string }> }
) {
  try {
    const { productId } = await params;
    const user = await getSessionUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const supabase = await createClient();

    const body = await request.json();
    const { content } = body;

    if (!content || typeof content !== "string" || content.trim().length === 0) {
      return NextResponse.json(
        { error: "Message content is required" },
        { status: 400 }
      );
    }

    if (content.length > 1000) {
      return NextResponse.json(
        { error: "Message too long (max 1000 chars)" },
        { status: 400 }
      );
    }

    const { data: membership } = await supabase.from("group_members").select("group_id").eq("product_id", productId).eq("user_id", user.id).maybeSingle();
    if (!membership?.group_id) return NextResponse.json({ error: "You must be a group member" }, { status: 403 });
    const { data, error } = await supabase
      .from("group_messages")
      .insert({
        product_id: productId,
        group_id: membership.group_id,
        user_id: user.id,
        content: content.trim(),
      })
      .select("id, content, created_at, user_id, product_id")
      .single();

    if (error) {
      console.error("Post message error:", error);
      
      // If RLS blocked this (user not a member), error code will be permission denied
      if (error.code === '42501' || error.message.includes('policy')) {
        return NextResponse.json(
          { error: "You must be a group member to post messages" },
          { status: 403 }
        );
      }
      
      return NextResponse.json(
        { error: "Failed to post message" },
        { status: 500 }
      );
    }

    // Fetch profile for the message author
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, avatar_url")
      .eq("id", user.id)
      .single();

    // Use user metadata as fallback for name/avatar
    const fullName = profile?.full_name || user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split("@")[0] || null;
    const avatarUrl = profile?.avatar_url || user.user_metadata?.avatar_url || user.user_metadata?.picture || null;

    return NextResponse.json({ 
      message: {
        ...data,
        profiles: {
          full_name: fullName,
          avatar_url: avatarUrl,
        },
      }
    });
  } catch (err) {
    console.error("Post message error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
