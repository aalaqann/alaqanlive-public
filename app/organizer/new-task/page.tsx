"use client";

import { useState } from "react";
import Link from "next/link";

type HistoryItem = {
  role: "organizer" | "assistant";
  content: string;
};

type StructuredTask = {
  title: string;
  date: string | null;
  start_time: string | null;
  end_time: string | null;
  location: string | null;
  needed_volunteers: number | null;
  hard_skills: string[];
  soft_skills: string[];
  equipment_provided: string[];
  equipment_to_bring: string[];
  age_limit: string | null;
  description_for_volunteers: string;
};

export default function NewTaskInterviewPage() {
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [structured, setStructured] = useState<StructuredTask | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [organizerId, setOrganizerId] = useState("");
  const [savingTask, setSavingTask] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const sendTurn = async () => {
    if (!input.trim()) return;
    setError(null);
    const nextHistory: HistoryItem[] = [...history, { role: "organizer", content: input.trim() }];
    setHistory(nextHistory);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/ai/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "ask",
          history: nextHistory,
          language: "ru"
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Ошибка AI-интервьюера");
      }
      setHistory((prev) => [...prev, { role: "assistant", content: data.reply }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось связаться с AI");
    } finally {
      setLoading(false);
    }
  };

  const finalize = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/ai/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "finalize",
          history,
          language: "ru"
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Ошибка финализации ТЗ");
      }
      setStructured(data.task as StructuredTask);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось получить структурированное ТЗ");
    } finally {
      setLoading(false);
    }
  };

  const saveTaskToDb = async () => {
    if (!structured || !organizerId) {
      setSaveMessage("Нужны organizerId и сформированное JSON-ТЗ.");
      return;
    }
    setSaveMessage(null);
    setSavingTask(true);
    try {
      const res = await fetch("/api/tasks/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizerId,
          description_raw: history.map((h) => `${h.role === "organizer" ? "Куратор" : "AI"}: ${h.content}`).join("\n"),
          task: structured
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Не удалось сохранить задачу");
      }
      setSaveMessage(`Задача сохранена в БД (id: ${data.id}). Она появится в списке задач куратора.`);
    } catch (e) {
      setSaveMessage(e instanceof Error ? e.message : "Ошибка сохранения задачи");
    } finally {
      setSavingTask(false);
    }
  };

  return (
    <main className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Новая задача: AI-интервьюер</h1>
          <p className="text-slate-300">
            Напишите задачу в свободной форме — ИИ задаст уточняющие вопросы и соберёт JSON-ТЗ.
          </p>
        </div>
        <Link href="/organizer" className="text-sm text-slate-300 hover:text-emerald-400">
          ← Назад к задачам
        </Link>
      </div>

      <section className="grid gap-4 lg:grid-cols-[2fr,1.3fr]">
        <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <h2 className="text-lg font-medium">Диалог с ИИ</h2>
          <div className="h-72 overflow-y-auto rounded-lg border border-slate-800 bg-slate-950/40 p-3 text-sm space-y-2">
            {history.length === 0 && (
              <p className="text-slate-400">
                Начните с фразы вроде:{" "}
                <span className="italic">"Нужны люди на эко-субботник в парке в эти выходные".</span>
              </p>
            )}
            {history.map((msg, idx) => (
              <div
                key={idx}
                className={
                  msg.role === "organizer"
                    ? "text-slate-100"
                    : "rounded-md bg-slate-800/80 px-2 py-1 text-emerald-200"
                }
              >
                <span className="text-[11px] uppercase tracking-wide text-slate-500">
                  {msg.role === "organizer" ? "Куратор" : "AI-интервьюер"}
                </span>
                <div>{msg.content}</div>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              className="flex-1 rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-emerald-400"
              placeholder="Опишите задачу или ответьте на вопрос ИИ…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (!loading) void sendTurn();
                }
              }}
            />
            <button
              onClick={() => void sendTurn()}
              disabled={loading || !input.trim()}
              className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-slate-950 disabled:opacity-50"
            >
              {loading ? "Ждём…" : "Отправить"}
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 text-xs text-slate-400">
            <span>AI-интервьюер работает на Gemini и хранит только текст диалога. Вы всегда можете отредактировать ТЗ вручную.</span>
            <button
              onClick={() => void finalize()}
              disabled={loading || history.length === 0}
              className="rounded-md border border-emerald-500 px-3 py-1 text-xs font-medium text-emerald-300 disabled:opacity-40"
            >
              Сформировать JSON-ТЗ
            </button>
          </div>

          {error && <p className="text-sm text-red-400">{error}</p>}
        </div>

        <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-medium">Интерфейс доверия: как ИИ понял задачу</h2>
            <span className="rounded-full bg-slate-800 px-2 py-1 text-[10px] uppercase tracking-wide text-slate-300">
              JSON schema
            </span>
          </div>
          {!structured && (
            <p className="text-sm text-slate-400">
              После нажатия на «Сформировать JSON-ТЗ» здесь появится структурированное ТЗ (название, дата, локация, навыки и т.п.).
            </p>
          )}
          {structured && (
            <>
              <div className="space-y-1 text-sm">
                <p>
                  <span className="text-slate-400">Название:</span> {structured.title}
                </p>
                <p className="text-slate-400">
                  Дата/время:{" "}
                  <span className="text-slate-100">
                    {structured.date ?? "не указано"} {structured.start_time && `с ${structured.start_time}`}
                    {structured.end_time && ` до ${structured.end_time}`}
                  </span>
                </p>
                <p className="text-slate-400">
                  Локация: <span className="text-slate-100">{structured.location ?? "не указана"}</span>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <TrustBadge title="Hard skills" items={structured.hard_skills} />
                <TrustBadge title="Soft skills" items={structured.soft_skills} />
                <TrustBadge title="Инвентарь, который мы даём" items={structured.equipment_provided} />
                <TrustBadge title="Что нужно принести волонтёру" items={structured.equipment_to_bring} />
              </div>

              <div className="space-y-1 text-xs">
                <p className="text-slate-400">Описание для волонтёров:</p>
                <p className="rounded-md bg-slate-950/60 p-2 text-slate-100">
                  {structured.description_for_volunteers}
                </p>
              </div>

              <p className="text-[11px] text-slate-500">
                Эти поля автоматически выделены ИИ из вашего описания. Проверьте их — если что-то не так, вы можете
                изменить данные перед публикацией задачи.
              </p>
              <div className="mt-2 space-y-2 text-xs">
                <label className="block text-slate-400">Ваш organizerId (UUID куратора)</label>
                <input
                  value={organizerId}
                  onChange={(e) => setOrganizerId(e.target.value)}
                  placeholder="Например, 550e8400-e29b-41d4-a716-446655440000"
                  className="w-full rounded-md border border-slate-800 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-emerald-400"
                />
                <button
                  onClick={() => void saveTaskToDb()}
                  disabled={savingTask}
                  className="mt-1 rounded-md bg-emerald-500 px-3 py-1 text-xs font-medium text-slate-950 disabled:opacity-50"
                >
                  {savingTask ? "Сохраняем задачу…" : "Сохранить задачу в БД"}
                </button>
                {saveMessage && <p className="text-slate-300">{saveMessage}</p>}
              </div>
            </>
          )}
        </div>
      </section>
    </main>
  );
}

function TrustBadge({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="space-y-1 rounded-md border border-slate-800 bg-slate-950/50 p-2">
      <p className="text-[11px] font-medium text-slate-300">{title}</p>
      <div className="flex flex-wrap gap-1">
        {items.length === 0 && <span className="text-[11px] text-slate-500">Не указано</span>}
        {items.map((item) => (
          <span
            key={item}
            className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-emerald-200"
          >
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}

