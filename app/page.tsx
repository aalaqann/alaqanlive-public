import Link from "next/link";

export default function HomePage() {
  return (
    <main className="space-y-8">
      <header className="glass rounded-2xl p-6 md:p-8">
        <p className="text-xs uppercase tracking-[0.22em] text-emerald-700">Sun Proactive Platform</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight md:text-5xl">ALaqanLIVE</h1>
        <p className="mt-4 max-w-3xl text-slate-700">
          AI-биржа социальных задач нового поколения: интервьюер собирает требования в строгий JSON, matching
          работает на embeddings, RAG отвечает без галлюцинаций, а vision-модуль подтверждает результат по фото.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-700">
          <span className="rounded-full border border-emerald-300 bg-emerald-100 px-3 py-1">Structured Outputs</span>
          <span className="rounded-full border border-cyan-300 bg-cyan-100 px-3 py-1">Semantic Matching</span>
          <span className="rounded-full border border-violet-300 bg-violet-100 px-3 py-1">RAG Guardrails</span>
          <span className="rounded-full border border-amber-300 bg-amber-100 px-3 py-1">Vision Verification</span>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        <RoleCard
          title="Я куратор проекта"
          description="Создавать задачи через AI-интервьюера и видеть прозрачный matching волонтёров."
          href="/organizer"
        />
        <RoleCard
          title="Я волонтёр"
          description="Заполнить профиль, получить умные рекомендации задач и задавать вопросы без галлюцинаций."
          href="/volunteer"
        />
        <RoleCard
          title="Демо: RAG и верификация"
          description="Техно-стенд для жюри: RAG-бот по ТЗ и vision-проверка результата по фото."
          href="/demo-task"
        />
      </section>
    </main>
  );
}

function RoleCard(props: { title: string; description: string; href: string }) {
  return (
    <Link
      href={props.href}
      className="glass flex flex-col justify-between rounded-xl p-5 transition hover:-translate-y-0.5 hover:border-emerald-500"
    >
      <div className="space-y-2">
        <h2 className="text-xl font-medium">{props.title}</h2>
        <p className="text-sm text-slate-700">{props.description}</p>
      </div>
      <span className="mt-4 text-sm font-medium text-emerald-400">
        Перейти →
      </span>
    </Link>
  );
}

