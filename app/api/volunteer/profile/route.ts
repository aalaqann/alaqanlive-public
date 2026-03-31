import { NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { embedText } from "@/lib/embeddings";

const ProfileSchema = z.object({
  userId: z.string().uuid(),
  name: z.string().min(1),
  bio: z.string().optional(),
  skills_text: z.string(),
  interests_text: z.string(),
  goals_text: z.string()
});

export async function POST(req: Request) {
  const json = await req.json();
  const parsed = ProfileSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const { userId, name, bio, skills_text, interests_text, goals_text } = parsed.data;

  const embeddingSource = [skills_text, interests_text, goals_text].filter(Boolean).join("\n\n");

  try {
    const embedding = await embedText(embeddingSource);

    await query(
      `
      INSERT INTO users (id, role, name, bio)
      VALUES ($1, 'volunteer', $2, $3)
      ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, bio = EXCLUDED.bio
    `,
      [userId, name, bio ?? null]
    );

    await query(
      `
      INSERT INTO volunteer_profiles (user_id, skills_text, interests_text, goals_text, skills_embedding)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (user_id) DO UPDATE
      SET skills_text = EXCLUDED.skills_text,
          interests_text = EXCLUDED.interests_text,
          goals_text = EXCLUDED.goals_text,
          skills_embedding = EXCLUDED.skills_embedding
    `,
      [userId, skills_text, interests_text, goals_text, embedding]
    );

    return NextResponse.json({ ok: true });
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error(e);
    return NextResponse.json({ error: "Failed to save profile" }, { status: 500 });
  }
}

