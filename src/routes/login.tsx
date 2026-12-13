import { createFileRoute } from "@tanstack/react-router";
import { OwnerLogin } from "@/components/owner-login";
import { Mark, Shell } from "@/components/shell";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Вход владельца — Mirror-info" }] }),
  component: Login,
});

function Login() {
  return (
    <Shell>
      <div className="shell grid min-h-[50vh] place-items-center">
        <div className="card w-full max-w-md p-6">
          <Mark />
          <h1 className="mt-4 font-display text-3xl">Вход владельца</h1>
          <p className="mt-2 text-muted">Одна почта. Первый раз — код из письма, дальше сайт помнит пароль.</p>
          <OwnerLogin />
        </div>
      </div>
    </Shell>
  );
}
