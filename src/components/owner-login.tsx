import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { authClient } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { confirmOwnerCodeFn, ownerGate, requestOwnerCode } from "@/lib/mirror/server";

const EMAIL_KEY = "mirror.owner.email";
const TOKEN_KEY = "grok-auth.bearer-token";

function authMessage(message: string) {
  if (/invalid email or password/i.test(message)) return "Неверная почта или пароль.";
  if (/password/i.test(message) && /short|least|characters|8/i.test(message)) return "Пароль не короче 8 знаков.";
  return message || "Вход не удался.";
}

function keepSession(token: string | null | undefined) {
  if (!token || typeof window === "undefined") return;
  try {
    sessionStorage.setItem(TOKEN_KEY, token);
  } catch {
    /* this browser keeps the cookie instead */
  }
}

export function OwnerLogin() {
  const { user, isPending } = useCurrentUserState();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [locked, setLocked] = useState(false);
  const [needCode, setNeedCode] = useState(false);
  const [remember, setRemember] = useState(true);
  const [reveal, setReveal] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(EMAIL_KEY);
      if (saved) setEmail(saved);
    } catch {
      /* storage off */
    }
    void ownerGate()
      .then((gate) => {
        if (gate.email) {
          setEmail(gate.email);
          setLocked(true);
        }
      })
      .catch(() => setError("Не удалось прочитать почту владельца."));
  }, []);

  async function enter(currentEmail: string, currentPassword: string) {
    const signup = await authClient.signUp.email({ email: currentEmail, password: currentPassword, name: "Владелец" });
    if (signup.error) {
      const message = signup.error.message || "";
      if (!/exist/i.test(message)) throw new Error(authMessage(message));
      const signed = await authClient.signIn.email({ email: currentEmail, password: currentPassword, rememberMe: remember });
      if (signed.error) throw new Error(authMessage(signed.error.message || ""));
      keepSession(signed.data?.token);
      return;
    }
    keepSession(signup.data?.token);
  }

  async function sendCode() {
    setError("");
    setReveal("");
    setBusy(true);
    try {
      if (password.length < 8) throw new Error("Пароль не короче 8 знаков.");
      const result = await requestOwnerCode({ data: { email } });
      setNeedCode(true);
      if (result.reveal) setReveal(result.reveal);
      setNote(result.sent ? "Код отправлен на почту. Введите его ниже." : "Письмо не ушло. Код для первого входа показан один раз.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Код не отправился.");
    } finally {
      setBusy(false);
    }
  }

  async function finish() {
    setError("");
    setBusy(true);
    try {
      if (password.length < 8) throw new Error("Пароль не короче 8 знаков.");
      if (!locked) await confirmOwnerCodeFn({ data: { email, code } });
      await enter(email, password);
      if (remember) {
        try {
          localStorage.setItem(EMAIL_KEY, email);
        } catch {
          /* ignore */
        }
        const Cred = (window as unknown as { PasswordCredential?: new (data: { id: string; password: string; name: string }) => Credential }).PasswordCredential;
        if (Cred && navigator.credentials?.store) {
          await navigator.credentials.store(new Cred({ id: email, password, name: "Владелец Mirror-info" })).catch(() => undefined);
        }
      }
      window.location.href = "/cabinet";
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Вход не удался.");
      setBusy(false);
    }
  }

  if (isPending) return <p className="text-muted">Проверяем вход…</p>;

  if (user) {
    return (
      <div className="grid gap-3">
        <p>Вы уже вошли. Пароль этого браузера сохранён для следующего раза.</p>
        <Link to="/cabinet" className="btn btn-primary">
          Открыть кабинет
        </Link>
      </div>
    );
  }

  return (
    <form
      className="mt-5 grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (locked || needCode) void finish();
        else void sendCode();
      }}
    >
      <label className="field">
        Почта владельца
        <input
          type="email"
          name="username"
          autoComplete="username"
          value={email}
          readOnly={locked}
          required
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
      <label className="field">
        Пароль
        <input
          type="password"
          name="password"
          autoComplete={locked ? "current-password" : "new-password"}
          value={password}
          required
          minLength={8}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
        Запомнить пароль на этом устройстве
      </label>
      {needCode && !locked ? (
        <label className="field">
          Код из письма
          <input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value)} required />
        </label>
      ) : null}
      {reveal ? <p className="pay-alert">Код: {reveal}</p> : null}
      {note ? <p className="text-sm text-muted">{note}</p> : null}
      {error ? (
        <p className="pay-alert" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? "Проверяем…" : locked || needCode ? "Войти" : "Прислать код на почту"}
      </button>
      <p className="text-sm text-muted">
        {locked
          ? "Почта владельца зафиксирована. После первого входа браузер подставляет пароль сам."
          : "Первый вход подтверждается кодом на почту. После этого почта больше не меняется."}
      </p>
    </form>
  );
}
