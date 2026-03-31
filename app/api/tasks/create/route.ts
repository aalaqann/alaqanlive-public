import { NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { embedText } from "@/lib/embeddings";

const BodySchema = z.object({
  organizerId: z.string().uuid(),
  description_raw: z.string().min(1),
  task: z.object({
    title: z.string(),
    date: z.string().nullable(),
    start_time: z.string().nullable(),
    end_time: z.string().nullable(),
    location: z.string().nullable(),
    needed_volunteers: z.number().nullable(),
    hard_skills: z.array(z.string()),
    soft_skills: z.array(z.string()),
    equipment_provided: z.array(z.string()),
    equipment_to_bring: z.array(z.string()),
    age_limit: z.string().nullable(),
    description_for_volunteers: z.string()
  })
});

export async function POST(req: Request) {
  const json = await req.json();
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const { organizerId, description_raw, task } = parsed.data;

  const source = [
    task.title,
    task.description_for_volunteers,
    task.hard_skills.join(", "),
    task.soft_skills.join(", ")
  ]
    .filter(Boolean)
    .join("\n\n");

  try {
    const embedding = await embedText(source);

    const startIso =
      task.date && task.start_time ? new Date(`${task.date}T${task.start_time}:00`).toISOString() : null;
    const endIso =
      task.date && task.end_time ? new Date(`${task.date}T${task.end_time}:00`).toISOString() : null;

    const { rows } = await query<{ id: string }>(
      `
      INSERT INTO tasks (organizer_id, title, description_raw, meta_json, start_datetime, end_datetime, location, requirements_embedding)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING id
      `,
      [organizerId, task.title, description_raw, task, startIso, endIso, task.location, embedding]
    );

    return NextResponse.json({ id: rows[0].id });
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error(e);
    return NextResponse.json({ error: "Failed to create task" }, { status: 500 });
  }
}

