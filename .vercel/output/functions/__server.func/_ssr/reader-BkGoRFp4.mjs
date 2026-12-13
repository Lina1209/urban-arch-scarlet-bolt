import { o as __toESM } from "../_runtime.mjs";
import { A as paginate, r as SAMPLE_TEXT } from "./studio.server-BryFCrWZ.mjs";
import { S as require_jsx_runtime, Y as require_react } from "../_libs/@tanstack/react-router+[...].mjs";
import { l as useMirror, r as Shell, t as ClientOnly } from "./shell-CgPglsLI.mjs";
import { n as Route$4 } from "./router-Dzhxdl54.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/reader-BkGoRFp4.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
function Paragraph({ text }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "mb-4 last:mb-0",
		children: text
	});
}
function ReaderPanel({ initialBook }) {
	const data = useMirror();
	const [bookId, setBookId] = (0, import_react.useState)(initialBook || data.books[0]?.id || "");
	const book = data.books.find((item) => item.id === bookId) ?? null;
	const pages = (0, import_react.useMemo)(() => book ? paginate(book.text) : [], [book]);
	const page = Math.min(book?.page ?? 0, Math.max(pages.length - 1, 0));
	const saved = data.bookmarks.some((item) => item.bookId === bookId && item.page === page);
	(0, import_react.useEffect)(() => {
		if (initialBook) setBookId(initialBook);
	}, [initialBook]);
	function go(next) {
		if (!book) return;
		const clamped = Math.max(0, Math.min(pages.length - 1, next));
		data.setBookPage(book.id, clamped);
	}
	function speak() {
		if (!pages[page] || !window.speechSynthesis) return;
		window.speechSynthesis.cancel();
		const utterance = new SpeechSynthesisUtterance(pages[page].slice(0, 900));
		utterance.lang = "ru-RU";
		window.speechSynthesis.speak(utterance);
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "grid gap-4 lg:grid-cols-[16rem_1fr]",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("aside", {
			className: "card p-4",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center justify-between gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "font-display text-2xl",
					children: "Полка"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "btn btn-ghost",
					onClick: () => {
						const id = data.addBook({
							title: "Лист на столе",
							text: SAMPLE_TEXT,
							origin: "пример"
						});
						setBookId(id);
					},
					children: "Пример"
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("ul", {
				className: "mt-3 grid gap-2",
				children: [data.books.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
					className: "text-sm text-muted",
					children: "Полка пуста. Можно открыть пример."
				}) : null, data.books.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: item.id === bookId ? "btn btn-primary w-full" : "btn btn-ghost w-full",
					onClick: () => setBookId(item.id),
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "truncate",
						children: item.title
					})
				}) }, item.id))]
			})]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("section", {
			className: "reader-stage overflow-hidden rounded-[1.25rem] border border-line",
			"data-theme": data.reader.theme,
			children: book ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center gap-2 border-b border-line/80 px-3 py-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0 flex-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "truncate font-display text-2xl",
								children: book.title
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-sm opacity-70",
								children: book.origin
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							className: "btn btn-ghost",
							onClick: () => data.setReader({ size: Math.max(15, data.reader.size - 1) }),
							children: "А−"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							className: "btn btn-ghost",
							onClick: () => data.setReader({ size: Math.min(26, data.reader.size + 1) }),
							children: "А+"
						}),
						[
							"paper",
							"sepia",
							"graphite"
						].map((theme) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							className: data.reader.theme === theme ? "btn btn-primary" : "btn btn-ghost",
							onClick: () => data.setReader({ theme }),
							children: theme === "paper" ? "Бумага" : theme === "sepia" ? "Сепия" : "Камень"
						}, theme)),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							className: "btn btn-ghost",
							onClick: () => data.toggleBookmark(book.id, page),
							children: saved ? "Закладка есть" : "Закладка"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							className: "btn btn-ghost",
							onClick: speak,
							children: "Вслух"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							className: "btn btn-ghost",
							onClick: () => data.removeBook(book.id),
							children: "Убрать"
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("article", {
					className: "reader-page mx-auto my-4 min-h-[24rem] max-w-2xl px-5 py-6 shadow-sm sm:px-8",
					style: {
						fontSize: `${data.reader.size}px`,
						lineHeight: 1.6
					},
					children: (pages[page] || "").split(/\n\n/).map((paragraph, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Paragraph, { text: paragraph }, `${page}-${index}`))
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between gap-3 border-t border-line/80 px-4 py-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							className: "btn btn-ghost",
							onClick: () => go(page - 1),
							disabled: page === 0,
							children: "Назад"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-sm",
							children: [
								page + 1,
								" / ",
								pages.length
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							className: "btn btn-ghost",
							onClick: () => go(page + 1),
							disabled: page >= pages.length - 1,
							children: "Дальше"
						})
					]
				})
			] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "reader-page m-4 p-6",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "font-display text-3xl",
					children: "Читальня"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-2 max-w-lg",
					children: "Тихая читальня: бумага, сепия или камень, закладка и чтение вслух."
				})]
			})
		})]
	});
}
function ReaderPage() {
	const { book } = Route$4.useSearch();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Shell, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "shell",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClientOnly, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReaderPanel, { initialBook: book }) })
	}) });
}
//#endregion
export { ReaderPage as component };
