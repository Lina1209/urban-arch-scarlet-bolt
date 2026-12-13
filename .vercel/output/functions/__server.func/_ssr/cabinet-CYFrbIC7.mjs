import { o as __toESM } from "../_runtime.mjs";
import { D as money, a as SERVICE_LABEL, c as blankRegion, g as defaultTariff, i as SERVICES, o as UNIT_LABEL, s as URGENCY_LABEL } from "./studio.server-BryFCrWZ.mjs";
import { S as require_jsx_runtime, Y as require_react, b as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { a as saveStudioTariff, c as useCurrentUserState, i as ownerDesk, o as updateIntakeStatus, r as Shell, s as updateRegion, t as ClientOnly } from "./shell-CgPglsLI.mjs";
import { t as engines } from "./translate-CNdt4zvM.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/cabinet-CYFrbIC7.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var URGENCIES = [
	"normal",
	"urgent",
	"express"
];
var UNITS = [
	"page",
	"word",
	"char"
];
function TariffEditor({ tariff, onChange }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "card p-4 sm:p-6",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex flex-wrap items-center justify-between gap-3",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "font-display text-3xl",
				children: "Тариф бюро"
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-1 max-w-2xl text-sm text-muted",
				children: "Эти ставки видите только вы. Публичный расчёт берёт их как есть: регионы не переводятся друг в друга по курсу, формат файла ставку не умножает."
			})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "btn btn-ghost",
					onClick: () => onChange({
						...tariff,
						regions: [...tariff.regions, blankRegion()]
					}),
					children: "Регион"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "btn btn-ghost",
					onClick: () => onChange(defaultTariff()),
					children: "Черновик"
				})]
			})]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "mt-5 grid gap-4",
			children: tariff.regions.map((region) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
				className: "rounded-2xl border border-line p-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid gap-3 sm:grid-cols-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "field",
								children: ["Регион", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									value: region.label,
									onChange: (event) => onChange(updateRegion(tariff, region.id, (item) => ({
										...item,
										label: event.target.value
									})))
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "field",
								children: ["Валюта", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									value: region.currency,
									onChange: (event) => onChange(updateRegion(tariff, region.id, (item) => ({
										...item,
										currency: event.target.value.toUpperCase()
									})))
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "field",
								children: ["Знак", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									value: region.symbol,
									onChange: (event) => onChange(updateRegion(tariff, region.id, (item) => ({
										...item,
										symbol: event.target.value
									})))
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex items-end",
								children: tariff.regions.length > 1 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									className: "btn btn-ghost",
									onClick: () => onChange({
										...tariff,
										regions: tariff.regions.filter((item) => item.id !== region.id)
									}),
									children: "Убрать"
								}) : null
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "mt-4 grid gap-3",
						children: SERVICES.map((service) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ServiceRow, {
							tariff,
							regionId: region.id,
							service,
							onChange
						}, service))
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-4 grid gap-3 sm:grid-cols-3",
						children: [
							URGENCIES.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "field",
								children: [
									URGENCY_LABEL[item],
									", коэф.",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "number",
										min: 0,
										step: "0.1",
										value: region.urgency[item],
										onChange: (event) => onChange(updateRegion(tariff, region.id, (current) => ({
											...current,
											urgency: {
												...current.urgency,
												[item]: Number(event.target.value) || 0
											}
										})))
									})
								]
							}, item)),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "field",
								children: ["OCR, сумма", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									min: 0,
									value: region.extras.ocr,
									onChange: (event) => onChange(updateRegion(tariff, region.id, (current) => ({
										...current,
										extras: {
											...current.extras,
											ocr: Number(event.target.value) || 0
										}
									})))
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "field",
								children: ["Вёрстка, сумма", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									min: 0,
									value: region.extras.layout,
									onChange: (event) => onChange(updateRegion(tariff, region.id, (current) => ({
										...current,
										extras: {
											...current.extras,
											layout: Number(event.target.value) || 0
										}
									})))
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "field",
								children: ["Рукопись, сумма", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									min: 0,
									value: region.extras.handwriting,
									onChange: (event) => onChange(updateRegion(tariff, region.id, (current) => ({
										...current,
										extras: {
											...current.extras,
											handwriting: Number(event.target.value) || 0
										}
									})))
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-sm font-semibold",
								children: "Коэффициенты языков"
							}),
							region.langs.map((item, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mt-2 grid grid-cols-[1fr_6rem_auto] gap-2",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										className: "min-h-11 rounded-xl border border-line bg-paper px-3",
										value: item.code,
										onChange: (event) => onChange(updateRegion(tariff, region.id, (current) => ({
											...current,
											langs: current.langs.map((langRow, row) => row === index ? {
												...langRow,
												code: event.target.value
											} : langRow)
										})))
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										className: "min-h-11 rounded-xl border border-line bg-paper px-3",
										type: "number",
										step: "0.05",
										value: item.k,
										onChange: (event) => onChange(updateRegion(tariff, region.id, (current) => ({
											...current,
											langs: current.langs.map((langRow, row) => row === index ? {
												...langRow,
												k: Number(event.target.value) || 0
											} : langRow)
										})))
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										className: "btn btn-ghost",
										onClick: () => onChange(updateRegion(tariff, region.id, (current) => ({
											...current,
											langs: current.langs.filter((_, row) => row !== index)
										}))),
										children: "×"
									})
								]
							}, `${region.id}-${index}`)),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								className: "btn btn-ghost mt-2",
								onClick: () => onChange(updateRegion(tariff, region.id, (current) => ({
									...current,
									langs: [...current.langs, {
										code: "en",
										k: 1
									}]
								}))),
								children: "Коэффициент"
							})
						]
					})
				]
			}, region.id))
		})]
	});
}
function ServiceRow({ tariff, regionId, service, onChange }) {
	const region = tariff.regions.find((item) => item.id === regionId);
	if (!region) return null;
	const rule = region.services[service];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "grid gap-2 sm:grid-cols-[8rem_1fr_8rem_8rem] sm:items-end",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "font-semibold",
				children: SERVICE_LABEL[service]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
				className: "field",
				children: ["Ставка", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
					type: "number",
					min: 0,
					value: rule.rate,
					onChange: (event) => onChange(updateRegion(tariff, regionId, (item) => ({
						...item,
						services: {
							...item.services,
							[service]: {
								...item.services[service],
								rate: Number(event.target.value) || 0
							}
						}
					})))
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
				className: "field",
				children: ["Единица", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
					value: rule.unit,
					onChange: (event) => onChange(updateRegion(tariff, regionId, (item) => ({
						...item,
						services: {
							...item.services,
							[service]: {
								...item.services[service],
								unit: event.target.value
							}
						}
					}))),
					children: UNITS.map((unit) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
						value: unit,
						children: UNIT_LABEL[unit]
					}, unit))
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
				className: "field",
				children: ["Минимум", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
					type: "number",
					min: 0,
					value: rule.min,
					onChange: (event) => onChange(updateRegion(tariff, regionId, (item) => ({
						...item,
						services: {
							...item.services,
							[service]: {
								...item.services[service],
								min: Number(event.target.value) || 0
							}
						}
					})))
				})]
			})
		]
	});
}
var STATUSES = [
	"Новая",
	"Оплата",
	"В работе",
	"Выполнена",
	"Отменена",
	"Открытый"
];
function CabinetPanel() {
	const { user, isPending } = useCurrentUserState();
	const [owner, setOwner] = (0, import_react.useState)(false);
	const [tariff, setTariff] = (0, import_react.useState)(defaultTariff());
	const [items, setItems] = (0, import_react.useState)([]);
	const [phase, setPhase] = (0, import_react.useState)("wait");
	const [note, setNote] = (0, import_react.useState)("");
	const [openId, setOpenId] = (0, import_react.useState)("");
	(0, import_react.useEffect)(() => {
		if (isPending || !user) return;
		let live = true;
		setPhase("wait");
		ownerDesk().then((desk) => {
			if (!live) return;
			setOwner(desk.owner);
			setTariff(desk.tariff);
			setItems(desk.items);
			setPhase("ready");
		}).catch(() => {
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
	}
	if (isPending || user && phase === "wait") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "text-muted",
		children: "Открываем кабинет владельца…"
	});
	if (!user) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "card max-w-xl p-5",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "font-display text-3xl",
				children: "Только владелец"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-2 text-muted",
				children: "Тариф, платные заявки и полный перевод не показываются гостю."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
				to: "/login",
				className: "btn btn-primary mt-4",
				children: "Войти"
			})
		]
	});
	if (phase === "error") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "text-pistachio",
		children: "Кабинет не открылся. Обновите страницу через минуту."
	});
	if (!owner) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "card max-w-xl p-5",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
			className: "font-display text-3xl",
			children: "Это не ваш кабинет"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "mt-2 text-muted",
			children: "Ставки и полный текст перевода видит только владелец бюро. Первым его занимает тот, кто открыл кабинет."
		})]
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "grid gap-5",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "grid gap-3 sm:grid-cols-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
						className: "card p-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm text-muted",
							children: "Заявки и переводы"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-1 font-display text-3xl",
							children: items.length
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
						className: "card p-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm text-muted",
							children: "Мемо"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-1 text-sm",
							children: "Скрипт памяти: повторный фрагмент не переводится заново, после передачи длинный текст отпускается."
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
						className: "card p-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm text-muted",
							children: "Графит"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-1 text-sm",
							children: "Скрипт пути: выбирает, как читать файл, и меняет шаг, если текстовый слой пуст."
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TariffEditor, {
				tariff,
				onChange: setTariff
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "btn btn-primary",
					onClick: () => {
						setNote("");
						saveStudioTariff({ data: tariff }).then((saved) => {
							setTariff(saved);
							setNote("Тариф назначен. Публичный расчёт уже берёт эти ставки.");
						}).catch((reason) => setNote(reason instanceof Error ? reason.message : "Тариф не сохранился."));
					},
					children: "Назначить тариф"
				}), note ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-sm",
					children: note
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-sm text-muted",
					children: "Пока не нажмёте, гости видят прежние ставки."
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "text-sm text-muted",
				children: [
					engines.google.label,
					" ещё не подключён. Открытый перевод идёт через ",
					engines.open.label,
					" и показывает гостю только начало. Полный текст лежит здесь."
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "grid gap-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						className: "font-display text-3xl",
						children: "Полные тексты"
					}),
					items.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-muted",
						children: "Пока пусто. Открытый перевод и платная заявка появятся здесь вместе с файлом."
					}) : null,
					items.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
						className: "card p-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-start justify-between gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "font-semibold",
										children: [
											item.kind === "paid" ? "Платная заявка" : "Открытый перевод",
											" · ",
											item.file_name
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "mt-1 text-sm text-muted",
										children: [
											Number(item.chars).toLocaleString("ru-RU"),
											" знаков · ",
											Number(item.words).toLocaleString("ru-RU"),
											" слов ·",
											" ",
											item.standard_pages,
											" стр. по 1800",
											item.physical_pages != null ? ` · в файле ${item.physical_pages}` : "",
											item.kind === "paid" && item.total != null ? ` · ${money(Number(item.total), item.symbol || "")}` : "",
											item.usd_amount ? ` · ${item.usd_amount} $` : ""
										]
									}),
									item.pay_status === "принята" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "mt-1 text-sm",
										children: [
											"Оплата принята",
											item.pay_brand ? ` · ${item.pay_brand}` : "",
											item.pay_last4 ? ` ···· ${item.pay_last4}` : ""
										]
									}) : null,
									item.pay_status === "ошибка" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "pay-alert mt-2",
										role: "alert",
										children: ["Оплата не прошла. ", item.pay_note || "Заявка сохранена, клиент может повторить."]
									}) : null,
									item.contact_name || item.contact ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "mt-1 text-sm",
										children: [
											item.contact_name,
											" · ",
											item.contact
										]
									}) : null,
									item.path_json ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "mt-1 text-sm text-muted",
										children: ["Графит: ", item.path_json]
									}) : null,
									item.comment ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "mt-2 text-sm",
										children: item.comment
									}) : null
								] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "field min-w-40",
									children: ["Статус", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
										value: item.status,
										onChange: (event) => {
											const status = event.target.value;
											updateIntakeStatus({ data: {
												id: item.id,
												status
											} }).then(() => reload());
										},
										children: STATUSES.map((status) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { children: status }, status))
									})]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								className: "btn btn-ghost mt-3",
								onClick: () => setOpenId(openId === item.id ? "" : item.id),
								children: openId === item.id ? "Скрыть полный перевод" : "Полный перевод"
							}),
							openId === item.id ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mt-3 grid gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-sm font-semibold",
									children: "Исходный файл"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", {
									className: "mt-1 max-h-80 overflow-auto whitespace-pre-wrap rounded-xl bg-paper p-3 text-sm",
									children: item.source_text || "—"
								})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-sm font-semibold",
									children: "Весь перевод"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", {
									className: "mt-1 max-h-80 overflow-auto whitespace-pre-wrap rounded-xl bg-paper p-3 text-sm",
									children: item.full_text || "Полный перевод ещё не передан. Для платной заявки здесь исходник, перевод делает владелец."
								})] })]
							}) : null
						]
					}, item.id))
				]
			})
		]
	});
}
function CabinetPage() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Shell, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "shell",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "font-display text-4xl",
				children: "Кабинет владельца"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-2 max-w-2xl text-muted",
				children: "Здесь назначаются тариф и расценки. Сюда приходят платные заявки и полный перевод. Гость видит только начало."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "mt-6",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClientOnly, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CabinetPanel, {}) })
			})
		]
	}) });
}
//#endregion
export { CabinetPage as component };
