import { NextResponse } from "next/server";
import { query } from "@/lib/db";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: Request, context: RouteContext) {
  const { id } = await context.params;
  try {
    const { rows } = await query<{
      id: string;
      title: string;
      description_raw: string;
      meta_json: any;
      start_datetime: string | null;
      end_datetime: string | null;
      location: string | null;
      status: string;
    }>("SELECT * FROM tasks WHERE id = $1", [id]);

    if (rows.length === 0) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    return NextResponse.json({ task: rows[0] });
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error(e);
    return NextResponse.json({ error: "Failed to load task" }, { status: 500 });
  }
}

