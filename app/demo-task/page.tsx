"use client";

import { useState } from "react";
import Link from "next/link";

export default function DemoTaskPage() {
  const [taskId, setTaskId] = useState("");
  const [volunteerId, setVolunteerId] = useState("");
  const [applicationId, setApplicationId] = useState("");

  const [question, setQuestion] = useState("");
  const [ragAnswer, setRagAnswer] = useState<string | null>(null);
  const [ragContext, setRagContext] = useState<string | null>(null);
  const [ragLoading, setRagLoading] = useState(false);
  const [ragError, setRagError] = useState<string | null>(null);

  const [imageUrl, setImageUrl] = useState("");
  const [verifyResult, setVerifyResult] = useState<{ verdict: string; comment: string } | null>(null);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const askQuestion = async () => {
    setRagError(null);
    setRagAnswer(null);
    setRagContext(null);
    if (!taskId || !question) {
      setRagError("Укажите taskId и вопрос.");
      return;
    }
    setRagLoading(true);
    try {
      const res = await fetch("/api/tasks/rag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId, question })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Ошибка RAG-бота");
      }
      setRagAnswer(data.answer);
      setRagContext(data.contextPreview);
    } catch (e) {
      setRagError(e instanceof Error ? e.message : "Не удалось получить ответ");
    } finally {
      setRagLoading(false);
    }
  };

  const verify = async () => {
    setVerifyError(null);
    setVerifyResult(null);
    if (!taskId || !volunteerId || !imageUrl) {
      setVerifyError("Укажите taskId, volunteerId и URL изображения.");
      return;
    }
    setVerifyLoading(true);
    try {
      const res = await fetch("/api/tasks/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskId,
          volunteerId,
          applicationId: applicationId || undefined,
          imageUrl
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Ошибка верификации");
      }
      setVerifyResult({ verdict: data.verdict, comment: data.comment });
    } catch (e) {
      setVerifyError(e instanceof Error ? e.message : "Не удалось проверить результат");
    } finally {
      setVerifyLoading(false);
    }
  };

  return (
    <main className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Демо-задача: RAG и верификация</h1>
          <p className="text-slate-300">
            Страница для демонстрации RAG-бота (без галлюцинаций) и vision-верификации результата по ТЗ.
          </p>
        </div>
        <Link href="/" className="text-sm text-slate-300 hover:text-emerald-400">
          ← На главную
        </Link>
      </div>

      <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-medium">RAG-бот для волонтёра</h2>
          <span className="rounded-full bg-slate-800 px-2 py-1 text-[10px] uppercase tracking-wide text-slate-300">
            Trust UI
          </span>
        </div>
        <p className="text-sm text-slate-300">
          Бот отвечает только из описания задачи, JSON-ТЗ и истории сообщений. Если данных нет — честно сообщает, что
          организатор это не указал.
        </p>

        <div className="grid gap-3 md:grid-cols-3 text-sm">
          <div className="space-y-2">
            <label className="block text-xs text-slate-400">taskId (UUID задачи)</label>
            <input
              value={taskId}
              onChange={(e) => setTaskId(e.target.value)}
              className="w-full rounded-md border border-slate-800 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-emerald-400"
            />
          </div>
          <div className="md:col-span-2 space-y-2">
            <label className="block text-xs text-slate-400">Вопрос волонтёра</label>
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              rows={2}
              className="w-full rounded-md border border-slate-800 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-emerald-400"
              placeholder="Нужно ли брать свои перчатки? Во сколько лучше приходить заранее?…"
            />
          </div>
        </div>

        <button
          onClick={() => void askQuestion()}
          disabled={ragLoading}
          className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-slate-950 disabled:opacity-50"
        >
          {ragLoading ? "Спрашиваем…" : "Задать вопрос RAG-боту"}
        </button>
        {ragError && <p className="text-sm text-red-400">{ragError}</p>}

        {ragAnswer && (
          <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/50 p-3 text-sm">
            <p className="text-xs text-slate-400">Ответ бота:</p>
            <p className="text-slate-100">{ragAnswer}</p>
            {ragContext && (
              <div className="mt-2 space-y-1 text-xs">
                <p className="text-slate-500">
                  ИИ опирался только на этот контекст (обрезан до нескольких килобайт):
                </p>
                <pre className="max-h-40 overflow-y-auto rounded bg-slate-900 p-2 text-[11px] text-slate-300">
                  {ragContext}
                </pre>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-medium">Верификация результата по фото</h2>
          <span className="rounded-full bg-slate-800 px-2 py-1 text-[10px] uppercase tracking-wide text-slate-300">
            Vision / Trust UI
          </span>
        </div>
        <p className="text-sm text-slate-300">
          Введите taskId, volunteerId и URL фото с мероприятия. Модель сравнит снимок с ТЗ и вернёт вердикт с
          комментариями.
        </p>

        <div className="grid gap-3 md:grid-cols-3 text-sm">
          <div className="space-y-2">
            <label className="block text-xs text-slate-400">taskId</label>
            <input
              value={taskId}
              onChange={(e) => setTaskId(e.target.value)}
              className="w-full rounded-md border border-slate-800 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-emerald-400"
            />
          </div>
          <div className="space-y-2">
            <label className="block text-xs text-slate-400">volunteerId</label>
            <input
              value={volunteerId}
              onChange={(e) => setVolunteerId(e.target.value)}
              className="w-full rounded-md border border-slate-800 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-emerald-400"
            />
          </div>
          <div className="space-y-2">
            <label className="block text-xs text-slate-400">applicationId (опционально)</label>
            <input
              value={applicationId}
              onChange={(e) => setApplicationId(e.target.value)}
              className="w-full rounded-md border border-slate-800 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-emerald-400"
              placeholder="Можно оставить пустым для демо"
            />
          </div>
        </div>

        <div className="space-y-2 text-sm">
          <label className="block text-xs text-slate-400">URL изображения (например, из Cloudinary / S3)</label>
          <input
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            className="w-full rounded-md border border-slate-800 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-emerald-400"
            placeholder="https://..."
          />
        </div>

        <button
          onClick={() => void verify()}
          disabled={verifyLoading}
          className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-slate-950 disabled:opacity-50"
        >
          {verifyLoading ? "Проверяем…" : "Проверить результат по фото"}
        </button>
        {verifyError && <p className="text-sm text-red-400">{verifyError}</p>}

        {verifyResult && (
          <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/50 p-3 text-sm">
            <p className="text-xs text-slate-400">Вердикт модели:</p>
            <p className="text-sm font-semibold text-emerald-300">
              {verifyResult.verdict === "approved" ? "Approved" : "Rejected"}
            </p>
            <p className="text-slate-100">{verifyResult.comment}</p>
            <p className="text-[11px] text-slate-500">
              Решение принято нейросетью на основе ТЗ задачи и загруженного фото. Куратор может переутвердить его вручную.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}

