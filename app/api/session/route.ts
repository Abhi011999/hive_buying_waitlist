import { NextRequest, NextResponse } from "next/server";
import { createClient, getSessionUser } from "@/lib/supabase/server";
export async function POST(request: NextRequest) {
  if (!(await getSessionUser()))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const country =
    request.headers.get("x-vercel-ip-country") ||
    request.headers.get("cf-ipcountry");
  if (country && /^[A-Z]{2}$/.test(country)) {
    const supabase = await createClient();
    const { error } = await supabase.rpc("hive_record_country", {
      code: country,
    });
    if (error)
      return NextResponse.json(
        { error: "Could not record country" },
        { status: 500 },
      );
  }
  return NextResponse.json({ success: true });
}
