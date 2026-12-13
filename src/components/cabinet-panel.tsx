import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { EditionDesk } from "@/components/edition-desk";
import { OwnerMoney } from "@/components/owner-money";
import { TariffEditor } from "@/components/tariff-editor";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { defaultTariff, money, type TariffBook } from "@/lib/mirror/model";
import { defaultFx, type FxBook, type PayoutCard } from "@/lib/mirror/pay";
import { ownerDesk, saveStudioTariff, updateIntakeStatus } from "@/lib/mirror/server";
import { engines } from "@/lib/mirror/translate";

const STATUSES = ["Связь", "Файл", "Оплата", "Готовый файл", "Новая", "В работе", "Выполнена", "Отменена", "Открытый"];
const PIPE = ["Связь", "Файл", "Оплата", "Готовый файл"];
type Desk = Awaited<ReturnType<typeof ownerDesk>>;

export function CabinetPanel() {
  const { user, isPending } = useCurrentUserState();
  const [owner, setOwner] = useState(false);
  const [tariff, setTariff] = useState<TariffBook>(defaultTariff());
  const [items, setItems] = useState<Desk["items"]>([]);
  const [fx, setFx] = useState<FxBook>(defaultFx());
  const [payout, setPayout] = useState<PayoutCard | null>(null);
  const [phase, setPhase] = useState<"wait" | "ready" | "error">("wait");
  const [note, setNote] = useState("");
  const [openId, setOpenId] = useState("");

  useEffect(() => {
    if (isPending || !user) return;
    let live = true;
    setPhase("wait");
    void ownerDesk()
      .then((desk) => {
        if (!live) return;
        setOwner(desk.owner);
        setTariff(desk.tariff);
        setItems(desk.items);
        if (desk.owner) {
          setFx(desk.fx);
          setPayout(desk.payout);
        }
        setPhase("ready");
      })
      .catch(() => {
        if (!live) return;
        setPhase("error");
      });
    return () => {
      live = false;
    };
  }, [isPending, user?.id]);

  async function reload() {
    const desk = await ownerDesk();
    setOwner(desk.owner);
    setTariff(desk.tariff);
    setItems(desk.items);
    if (desk.owner) {
      setFx(desk.fx);
      setPayout(desk.payout);
    }
  }

  if (isPending || (user && phase === "wait")) return <p className="text-muted">Открываем кабинет владельца…</p>;

  if (!user) {
    return (
      <section className="card max-w-xl p-5">
        <h2 className="font-display text-3xl">Только владелец</h2>
        <p className="mt-2 text-muted">Тариф, платные заявки и полный перевод не показываются гостю.</p>
        <Link to="/login" className="btn btn-primary mt-4">
          Войти
        </Link>
      </section>
    );
  }

  if (phase === "error") {
    return <p className="text-pistachio">Кабинет не открылся. Обновите страницу через минуту.</p>;
  }

  if (!owner) {
    return (
      <section className="card max-w-xl p-5">
        <h2 className="font-display text-3xl">Это не ваш кабинет</h2>
        <p className="mt-2 text-muted">Кабинет открывается только с почты владельца. Сначала подтвердите код из письма.</p>
      </section>
    );
  }

  return (
    <div className="grid gap-5">
      <section className="grid gap-3 sm:grid-cols-3">
        <article className="card p-4">
          <p className="text-sm text-muted">Заявки и переводы</p>
          <p className="mt-1 font-display text-3xl">{items.length}</p>
        </article>
        <article className="card p-4">
          <p className="text-sm text-muted">Мемо</p>
          <p className="mt-1 text-sm">Скрипт памяти: повторный фрагмент не переводится заново, после передачи длинный текст отпускается.</p>
        </article>
        <article className="card p-4">
          <p className="text-sm text-muted">Графит</p>
          <p className="mt-1 text-sm">Скрипт пути: выбирает, как читать файл, и меняет шаг, если текстовый слой пуст.</p>
        </article>
      </section>

      <OwnerMoney fx={fx} payout={payout} onSaved={() => void reload()} />

      <TariffEditor tariff={tariff} onChange={setTariff} />
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setNote("");
            void saveStudioTariff({ data: tariff })
              .then((saved) => {
                setTariff(saved);
                setNote("Тариф назначен. Публичный расчёт уже берёт эти ставки.");
              })
              .catch((reason: unknown) => setNote(reason instanceof Error ? reason.message : "Тариф не сохранился."));
          }}
        >
          Назначить тариф
        </button>
        {note ? <p className="text-sm">{note}</p> : <p className="text-sm text-muted">Пока не нажмёте, гости видят прежние ставки.</p>}
      </div>
      <p className="text-sm text-muted">
        {engines.google.label} ещё не подключён. Открытый перевод идёт через {engines.open.label} и показывает гостю только начало. Полный текст лежит здесь.
      </p>

      <section className="grid gap-3">
        <h2 className="font-display text-3xl">Полные тексты</h2>
        {items.length === 0 ? <p className="text-muted">Пока пусто. Открытый перевод и платная заявка появятся здесь вместе с файлом.</p> : null}
        {items.map((item) => (
          <article key={item.id} className="card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold">
                  {item.kind === "paid" ? "Платная заявка" : "Открытый перевод"} · {item.file_name}
                </p>
                <p className="mt-1 text-sm text-muted">
                  {Number(item.chars).toLocaleString("ru-RU")} знаков · {Number(item.words).toLocaleString("ru-RU")} слов ·{" "}
                  {item.standard_pages} стр. по 1800
                  {item.physical_pages != null ? ` · в файле ${item.physical_pages}` : ""}
                  {item.kind === "paid" && item.total != null ? ` · ${money(Number(item.total), item.symbol || "")}` : ""}
                  {item.usd_amount ? ` · ${item.usd_amount} $` : ""}
                </p>
                {item.pay_status === "принята" ? (
                  <p className="mt-1 text-sm">Оплата принята{item.pay_brand ? ` · ${item.pay_brand}` : ""}{item.pay_last4 ? ` ···· ${item.pay_last4}` : ""}</p>
                ) : null}
                {item.pay_status === "ошибка" ? (
                  <p className="pay-alert mt-2" role="alert">
                    Оплата не прошла. {item.pay_note || "Заявка сохранена, клиент может повторить."}
                  </p>
                ) : null}
                {item.contact_name || item.contact ? (
                  <p className="mt-1 text-sm">
                    Связь: {item.contact_name} · {item.contact}
                  </p>
                ) : null}
                {item.kind === "paid" ? (
                  <p className="mt-2 flex flex-wrap gap-2 text-sm">
                    {PIPE.map((step) => (
                      <span key={step} className={item.status === step ? "font-semibold text-pistachio" : "text-muted"}>
                        {step}
                      </span>
                    ))}
                  </p>
                ) : null}
                {item.path_json ? <p className="mt-1 text-sm text-muted">Графит: {item.path_json}</p> : null}
                {item.comment ? <p className="mt-2 text-sm">{item.comment}</p> : null}
              </div>
              <label className="field min-w-40">
                Статус
                <select
                  value={item.status}
                  onChange={(event) => {
                    const status = event.target.value;
                    void updateIntakeStatus({ data: { id: item.id, status } }).then(() => reload());
                  }}
                >
                  {STATUSES.map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </select>
              </label>
            </div>
            <button type="button" className="btn btn-ghost mt-3" onClick={() => setOpenId(openId === item.id ? "" : item.id)}>
              {openId === item.id ? "Скрыть редакцию" : "Редакция файла"}
            </button>
            {openId === item.id ? (
              <EditionDesk
                id={item.id}
                fileName={item.file_name}
                source={item.source_text || ""}
                initial={item.edited_text || item.full_text || ""}
                srcLang={item.src_lang || "auto"}
                tgtLang={item.tgt_lang || "ru"}
                onDone={() => void reload()}
              />
            ) : null}
          </article>
        ))}
      </section>
    </div>
  );
}
