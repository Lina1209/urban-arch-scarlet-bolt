import { createFileRoute } from "@tanstack/react-router";
import { ClientOnly, Shell } from "@/components/shell";
import { PricePanel } from "@/components/price-panel";

export const Route = createFileRoute("/price")({
  head: () => ({ meta: [{ title: "Расчёт — Mirror-info" }] }),
  component: PricePage,
});

function PricePage() {
  return (
    <Shell>
      <div className="shell">
        <p className="text-sm font-semibold text-pistachio">Ставки владельца</p>
        <h1 className="mt-1 font-display text-4xl">Сумма только по файлу</h1>
        <p className="mt-3 max-w-2xl text-muted">
          Редактировать тариф здесь нельзя. Владелец назначает ставки в кабинете, а счётчик не принимает текст, набранный руками.
        </p>
        <div className="mt-6">
          <ClientOnly>
            <PricePanel />
          </ClientOnly>
        </div>
      </div>
    </Shell>
  );
}
