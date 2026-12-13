import { createFileRoute } from "@tanstack/react-router";
import { ClientOnly, Shell } from "@/components/shell";
import { ReaderPanel } from "@/components/reader-panel";

type ReaderSearch = { book: string };

export const Route = createFileRoute("/reader")({
  validateSearch: (search: Record<string, unknown>): ReaderSearch => ({
    book: typeof search.book === "string" ? search.book : "",
  }),
  head: () => ({ meta: [{ title: "Читалка — Mirror-info" }] }),
  component: ReaderPage,
});

function ReaderPage() {
  const { book } = Route.useSearch();
  return (
    <Shell>
      <div className="shell">
        <ClientOnly>
          <ReaderPanel initialBook={book} />
        </ClientOnly>
      </div>
    </Shell>
  );
}
