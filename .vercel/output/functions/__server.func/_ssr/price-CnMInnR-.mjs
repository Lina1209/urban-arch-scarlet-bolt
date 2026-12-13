import { o as __toESM } from "../_runtime.mjs";
import { D as money, a as SERVICE_LABEL, g as defaultTariff, i as SERVICES, o as UNIT_LABEL, s as URGENCY_LABEL, y as formatUnits } from "./studio.server-BryFCrWZ.mjs";
import { S as require_jsx_runtime, Y as require_react, b as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { l as useMirror, r as Shell, t as ClientOnly } from "./shell-CgPglsLI.mjs";
import { r as loadTariff, t as fileQuote } from "./publish-CZHZ6ERa.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/price-CnMInnR-.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var URGENCIES = [
	"normal",
	"urgent",
	"express"
];
function PricePanel() {
	const draft = useMirror((state) => state.draft);
	const [tariff, setTariff] = (0, import_react.useState)(defaultTariff());
	const [regionId, setRegionId] = (0, import_react.useState)("");
	const [services, setServices] = (0, import_react.useState)(["translate"]);
	const [urgency, setUrgency] = (0, import_react.useState)("normal");
	const [ready, setReady] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => {
		loadTariff().then((next) => {
			if (next) {
				setTariff(next);
				setRegionId((current) => current || next.regions[0]?.id || "");
			}
			setReady(true);
		});
	}, []);
	const region = tariff.regions.find((item) => item.id === regionId) ?? tariff.regions[0];
	const priced = fileQuote(tariff, draft.chars, draft.words, services, urgency, {
		ocr: false,
		layout: false,
		handwriting: false
	}, region?.id || "", "ru");
	function toggle(service) {
		setServices((current) => {
			const next = current.includes(service) ? current.filter((item) => item !== service) : [...current, service];
			return next.length ? next : current;
		});
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "card p-4 sm:p-6",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "font-display text-3xl",
				children: "Расчёт по файлу"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-1 max-w-xl text-sm text-muted",
				children: "Ставки назначает владелец в кабинете. Здесь их нельзя править. Объём берётся только из загруженного файла, не из набранного текста."
			}),
			!ready ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-4 text-sm text-muted",
				children: "Читаем тариф владельца…"
			}) : null,
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "mt-4 flex flex-wrap gap-2",
				children: tariff.regions.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: item.id === region?.id ? "btn btn-primary" : "btn btn-ghost",
					onClick: () => setRegionId(item.id),
					children: item.label
				}, item.id))
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "mt-3 flex flex-wrap gap-2",
				children: SERVICES.map((service) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: services.includes(service) ? "btn btn-primary" : "btn btn-ghost",
					onClick: () => toggle(service),
					children: SERVICE_LABEL[service]
				}, service))
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
				className: "field mt-3 max-w-xs",
				children: ["Срок", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
					value: urgency,
					onChange: (event) => setUrgency(event.target.value),
					children: URGENCIES.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
						value: item,
						children: URGENCY_LABEL[item]
					}, item))
				})]
			}),
			draft.chars ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "mt-4 text-sm text-muted",
					children: [
						draft.name || "Файл",
						" · ",
						draft.chars.toLocaleString("ru-RU"),
						" знаков · ",
						draft.words.toLocaleString("ru-RU"),
						" слов ·",
						" ",
						(draft.chars / 1800).toLocaleString("ru-RU", { maximumFractionDigits: 2 }),
						" стр. по 1800",
						draft.physicalPages != null ? ` · в файле ${draft.physicalPages}` : ""
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-2 font-display text-4xl",
					children: priced.empty ? "Выберите услугу" : money(priced.total, priced.symbol)
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
					className: "mt-2 text-sm text-muted",
					children: priced.lines.map((line) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", { children: [
						SERVICE_LABEL[line.service],
						" · ",
						formatUnits(line.units, line.unit),
						" ",
						UNIT_LABEL[line.unit],
						" × ",
						line.rate,
						" =",
						" ",
						money(line.sum, priced.symbol)
					] }, line.service))
				})
			] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-4 text-muted",
				children: "Сначала загрузите файл на странице перевода. Без файла сумма не считается."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
				to: "/",
				hash: "paid",
				className: "btn btn-primary mt-5",
				children: "Платная заявка владельцу"
			})
		]
	});
}
function PricePage() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Shell, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "shell",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-sm font-semibold text-pistachio",
				children: "Ставки владельца"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "mt-1 font-display text-4xl",
				children: "Сумма только по файлу"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-3 max-w-2xl text-muted",
				children: "Редактировать тариф здесь нельзя. Владелец назначает ставки в кабинете, а счётчик не принимает текст, набранный руками."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "mt-6",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClientOnly, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PricePanel, {}) })
			})
		]
	}) });
}
//#endregion
export { PricePage as component };
