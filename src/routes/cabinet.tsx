import { createFileRoute } from "@tanstack/react-router";
import { CabinetPanel } from "@/components/cabinet-panel";
import { ClientOnly, Shell } from "@/components/shell";

export const Route = createFileRoute("/cabinet")({
  head: () => ({ meta: [{ title: "Кабинет — Mirror-info" }] }),
  component: CabinetPage,
});

function CabinetPage() {
  return (
    <Shell>
      <div className="shell">
        <h1 className="font-display text-4xl">Кабинет владельца</h1>
        <p className="mt-2 max-w-2xl text-muted">
          Здесь назначаются тариф и расценки. Сюда приходят платные заявки и полный перевод. Гость видит только начало.
        </p>
        <div className="mt-6">
          <ClientOnly>
            <CabinetPanel />
          </ClientOnly>
        </div>
      </div>
    </Shell>
  );
}
