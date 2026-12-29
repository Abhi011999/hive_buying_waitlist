import { NextRequest, NextResponse } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { createClient } from "@/lib/supabase/server";
export async function POST(request: NextRequest) {
  const { name, email, phone, message } = await request
    .json()
    .catch(() => ({}));
  if (
    typeof name !== "string" ||
    name.trim().length < 2 ||
    name.length > 100 ||
    typeof phone !== "string" ||
    !/^\+?\d{10,15}$/.test(phone) ||
    typeof message !== "string" ||
    !message.trim() ||
    message.length > 4000 ||
    typeof email !== "string" ||
    (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
  )
    return NextResponse.json(
      { error: "Check your contact details and message" },
      { status: 400 },
    );
  const limiter = new Ratelimit({
    redis: Redis.fromEnv(),
    limiter: Ratelimit.slidingWindow(3, "10 m"),
    prefix: "hive-support",
  });
  const ip =
    request.headers.get("x-vercel-forwarded-for") ||
    request.headers.get("x-forwarded-for")?.split(",")[0] ||
    "unknown";
  try {
    if (!(await limiter.limit(ip)).success)
      return NextResponse.json({ error: "Try again later" }, { status: 429 });
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("hive_support_request", {
      ticket_name: name,
      ticket_email: email,
      ticket_phone: phone,
      ticket_message: message,
    });
    if (error) throw error;
    return NextResponse.json({ id: data });
  } catch (error) {
    console.error("Support request failed", error);
    return NextResponse.json(
      { error: "Unable to submit. Please try again." },
      { status: 500 },
    );
  }
}
