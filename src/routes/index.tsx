import { createFileRoute } from "@tanstack/react-router";
import { ClientOnly, Shell } from "@/components/shell";
import { TranslatorPanel } from "@/components/translator-panel";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Перевод документов — Mirror-info" }] }),
  component: Home,
});

function Home() {
  return (
    <Shell>
      <div className="shell">
        <div className="grid items-end gap-6 pb-8 lg:grid-cols-[1.3fr_0.7fr]">
          <div>
            <p className="text-sm font-semibold tracking-wide text-pistachio">Бюро тихих документов</p>
            <h1 className="mt-2 max-w-xl font-display text-4xl leading-tight sm:text-5xl">
              Файл читается здесь и переводится целиком
            </h1>
            <p className="mt-4 max-w-xl text-lg text-muted">
              TXT, Word, PDF, EPUB, FB2 и фото страницы. На главной только счётчик символов и страниц. Ставки и ограничения назначает владелец в кабинете.
            </p>
          </div>
          <aside className="card p-5">
            <p className="font-display text-2xl">Как перевести</p>
            <ol className="mt-3 grid gap-2 text-sm">
              <li>1. Загрузите файл любого из принятых форматов.</li>
              <li>2. Счётчик покажет символы и страницы этого файла.</li>
              <li>3. Выберите языки — перевод выйдет целиком.</li>
            </ol>
          </aside>
        </div>
        <ClientOnly>
          <TranslatorPanel />
        </ClientOnly>
      </div>
    </Shell>
  );
}
