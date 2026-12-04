import { NextResponse } from "next/server";
import { getPublicPlatformConfig } from "@/features/settings/lib/public-config.server";

export const dynamic = "force-dynamic";

export async function GET() {
  const data = await getPublicPlatformConfig();
  return NextResponse.json({
    success: true,
    data,
  });
}
