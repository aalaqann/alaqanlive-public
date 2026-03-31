import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function GET() {
  try {
    const { rows } = await query<{
      id: string;
      title: string;
      start_datetime: string | null;
      location: string | null;
      status: string;
    }>(
      `
      SELECT id, title, start_datetime, location, status
      FROM tasks
      ORDER BY created_at DESC
      LIMIT 50
      `
    );

    return NextResponse.json({ tasks: rows });
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error(e);
    return NextResponse.json({ error: "Failed to load tasks" }, { status: 500 });
  }
}

