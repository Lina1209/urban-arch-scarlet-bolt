import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { SignedIn, SignedOut, UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { pullAndMerge, setRemote, useMirror } from "@/lib/mirror/store";

const LINKS = [
  { to: "/", label: "Перевод" },
  { to: "/reader", label: "Читалка" },
  { to: "/price", label: "Расчёт" },
  { to: "/cabinet", label: "Кабинет" },
] as const;

export function Mark() {
  return (
    <svg viewBox="0 0 32 32" className="h-9 w-9 shrink-0" aria-hidden>
      <rect x="3.5" y="5" width="16" height="22" rx="1.6" className="fill-sheet stroke-pistachio" strokeWidth="1.4" />
      <rect x="12" y="5" width="16.5" height="22" rx="1.6" className="fill-pistachio-soft stroke-ink" strokeWidth="1.4" />
      <path d="M15 21.5h9" className="stroke-graphite" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function ClientOnly({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const hydrate = useMirror((state) => state.hydrate);
  const hydrated = useMirror((state) => state.hydrated);
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  if (!hydrated) return fallback ?? <p className="text-muted">Открываем мастерскую…</p>;
  return children;
}

export function Shell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { user, isPending } = useCurrentUserState();
  useEffect(() => {
    if (isPending) return;
    setRemote(Boolean(user));
    if (!user) return;
    void pullAndMerge().catch(() => {
      useMirror.setState({
        remote: "error",
        syncError: "Аккаунт пока не ответил. Кабинет работает в этом браузере.",
      });
    });
  }, [isPending, user?.id]);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-line bg-paper/95 backdrop-blur">
        <div className="shell flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
          <Link to="/" className="flex items-center gap-2 text-ink no-underline">
            <Mark />
            <span>
              <span className="block font-display text-xl leading-none">Mirror-info</span>
              <span className="text-sm text-muted">транслятор и читалка</span>
            </span>
          </Link>
          <nav className="flex max-w-full gap-1 overflow-x-auto" aria-label="Разделы">
            {LINKS.map((link) => (
              <Link key={link.to} to={link.to} className="nav-link" data-active={pathname === link.to}>
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <SignedOut>
              <Link to="/login" className="btn btn-ghost">
                Войти
              </Link>
            </SignedOut>
            <SignedIn>
              <UserButton />
            </SignedIn>
          </div>
        </div>
      </header>
      <main className="flex-1 py-8">{children}</main>
      <footer className="border-t border-line py-6 text-sm text-muted">
        <div className="shell flex flex-wrap items-end justify-between gap-4">
          <div>
            <p>© Lina Winter · Mirror-info · 2026</p>
            <p className="mt-1 flex flex-wrap gap-3">
              <a href="https://mirror-info.forum2x2.ru/" target="_blank" rel="noreferrer">
                Сайт
              </a>
              <a href="https://mirror-info.forum2x2.ru/publi" target="_blank" rel="noreferrer">
                Публикации
              </a>
              <a href="https://pin.it/4e2vPMAMm" target="_blank" rel="noreferrer">
                Pinterest
              </a>
              <a href="https://github.com/Lina1209/Mirror-info-" target="_blank" rel="noreferrer">
                GitHub
              </a>
            </p>
          </div>
          <p className="max-w-sm">Файлы до 15 МБ. Сам файл остаётся в браузере; текстовые фрагменты передаются выбранному переводчику.</p>
        </div>
      </footer>
    </div>
  );
}
