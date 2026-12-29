import { recordLocation } from "@/lib/session-location";
import { after, NextRequest, NextResponse } from "next/server";
import { createClient, getSessionUser } from "@/lib/supabase/server";
export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const supabase = await createClient();
  after(() => recordLocation(request.headers, user.id, supabase));
  const country =
    request.headers.get("x-vercel-ip-country") ||
    request.headers.get("cf-ipcountry");
  if (
    Date.now() - Date.parse(user.created_at) < 86400000 &&
    country &&
    /^[A-Z]{2}$/.test(country)
  ) {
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
