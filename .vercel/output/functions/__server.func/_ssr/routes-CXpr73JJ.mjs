import { o as __toESM } from "../_runtime.mjs";
import { D as money, E as maskCard, R as usdLabel, d as checkExpiry, f as checkHolder, g as defaultTariff, h as defaultFx, l as checkCharge, m as countText, p as convertQuote, t as LANGS, u as checkCvc, v as explainPayError } from "./studio.server-BryFCrWZ.mjs";
import { S as require_jsx_runtime, Y as require_react } from "../_libs/@tanstack/react-router+[...].mjs";
import { l as useMirror, r as Shell, t as ClientOnly } from "./shell-CgPglsLI.mjs";
import { a as readSource, i as memoStats, n as holdSource, o as translateDocument, r as memoCompact, t as engines } from "./translate-CNdt4zvM.mjs";
import { a as payOrder, i as notePayFailure, n as loadOffer, o as sendToOwner, t as fileQuote } from "./publish-CZHZ6ERa.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/routes-CXpr73JJ.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
function PaySheet({ id, token, charge, symbol, onPaid }) {
	const [method, setMethod] = (0, import_react.useState)("card");
	const [holder, setHolder] = (0, import_react.useState)("");
	const [number, setNumber] = (0, import_react.useState)("");
	const [exp, setExp] = (0, import_react.useState)("");
	const [cvc, setCvc] = (0, import_react.useState)("");
	const [problem, setProblem] = (0, import_react.useState)(null);
	const [busy, setBusy] = (0, import_react.useState)(false);
	async function fail(error) {
		const next = explainPayError(error);
		setProblem(next);
		await notePayFailure(id, token, next.message);
	}
	async function payCard() {
		setProblem(null);
		try {
			checkCharge(charge);
			checkHolder(holder);
			checkExpiry(exp);
			checkCvc(cvc);
			const card = maskCard(number);
			setBusy(true);
			await payOrder({
				id,
				token,
				method: "card",
				brand: card.brand,
				last4: card.last4,
				exp
			});
			setNumber("");
			setCvc("");
			onPaid();
		} catch (error) {
			await fail(error);
		} finally {
			setBusy(false);
		}
	}
	async function payWallet() {
		setProblem(null);
		setBusy(true);
		try {
			checkCharge(charge);
			if (typeof window === "undefined" || !("PaymentRequest" in window)) throw Object.assign(/* @__PURE__ */ new Error("wallet"), { name: "NotSupportedError" });
			const result = await new PaymentRequest([{
				supportedMethods: "basic-card",
				data: { supportedNetworks: [
					"visa",
					"mastercard",
					"mir"
				] }
			}], { total: {
				label: "Перевод Mirror-info",
				amount: {
					currency: charge.currency,
					value: charge.local.toFixed(2)
				}
			} }).show();
			try {
				const details = result.details;
				const card = maskCard(String(details.cardNumber || ""));
				await payOrder({
					id,
					token,
					method: "wallet",
					brand: card.brand,
					last4: card.last4,
					exp: ""
				});
				await result.complete("success");
				onPaid();
			} catch (error) {
				await result.complete("fail").catch(() => void 0);
				throw error;
			}
		} catch (error) {
			await fail(error);
		} finally {
			setBusy(false);
		}
	}
	const calm = problem?.code === "cancelled";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mt-4 grid gap-3 rounded-2xl border border-line bg-paper p-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-sm font-semibold text-pistachio",
					children: "Оплата"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-1 font-display text-3xl",
					children: money(charge.local, symbol)
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "text-sm text-muted",
					children: [
						usdLabel(charge.usd),
						" · курс бюро ",
						charge.rate ? charge.rate.toLocaleString("ru-RU") : "не задан",
						" ",
						charge.currency
					]
				})
			] }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: method === "card" ? "btn btn-primary" : "btn btn-ghost",
					onClick: () => setMethod("card"),
					children: "Карта"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: method === "wallet" ? "btn btn-primary" : "btn btn-ghost",
					onClick: () => setMethod("wallet"),
					children: "Google Wallet"
				})]
			}),
			method === "card" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid gap-3 sm:grid-cols-2",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "field sm:col-span-2",
						children: ["Имя на карте", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							value: holder,
							autoComplete: "cc-name",
							onChange: (event) => setHolder(event.target.value)
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "field sm:col-span-2",
						children: ["Номер", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							value: number,
							inputMode: "numeric",
							autoComplete: "cc-number",
							onChange: (event) => setNumber(event.target.value)
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "field",
						children: ["Срок", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							value: exp,
							inputMode: "numeric",
							autoComplete: "cc-exp",
							placeholder: "ММ/ГГ",
							onChange: (event) => setExp(event.target.value)
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "field",
						children: ["Код", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							value: cvc,
							inputMode: "numeric",
							autoComplete: "cc-csc",
							onChange: (event) => setCvc(event.target.value)
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm text-muted sm:col-span-2",
						children: "Номер целиком не хранится: в кабинет уходят только бренд и последние 4 цифры."
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "btn btn-primary sm:col-span-2",
						disabled: busy,
						onClick: () => void payCard(),
						children: busy ? "Проверяем оплату…" : "Оплатить картой"
					})
				]
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-sm text-muted",
					children: "Google Wallet откроет сохранённые карты. Если окно не появилось, оплатите картой — заявка уже лежит у владельца."
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "btn btn-primary",
					disabled: busy,
					onClick: () => void payWallet(),
					children: busy ? "Ждём кошелёк…" : "Оплатить через Google Wallet"
				})]
			}),
			problem ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "pay-alert",
				"data-tone": calm ? "cancel" : "stop",
				role: "alert",
				children: problem.message
			}) : null
		]
	});
}
var PDF = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js";
var PDF_WORKER = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js";
var MAMMOTH = "https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js";
var JSZIP = "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js";
var TESS = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
var loads = /* @__PURE__ */ new Map();
function loadScript(src) {
	const cached = loads.get(src);
	if (cached) return cached;
	const pending = new Promise((resolve, reject) => {
		const script = document.createElement("script");
		script.src = src;
		script.async = true;
		script.onload = () => resolve();
		script.onerror = () => reject(/* @__PURE__ */ new Error("Не удалось загрузить модуль чтения файла."));
		document.head.appendChild(script);
	});
	loads.set(src, pending);
	return pending;
}
var ocrPromise = null;
async function ocrWorker() {
	if (!ocrPromise) ocrPromise = (async () => {
		await loadScript(TESS);
		return window.Tesseract.createWorker("rus+eng");
	})();
	return ocrPromise;
}
async function ocrImage(source) {
	return ((await (await ocrWorker()).recognize(source)).data.text || "").trim();
}
function htmlToText(html) {
	return html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|h1|h2|h3|li|tr|section)>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&/g, "&").replace(/</g, "<").replace(/>/g, ">").replace(/"/g, "\"").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").replace(/[ \t]{2,}/g, " ").trim();
}
function rtfToText(raw) {
	return raw.replace(/\\par[d]?/g, "\n").replace(/\\'[0-9a-fA-F]{2}/g, " ").replace(/\\[a-z]+-?\d* ?/gi, "").replace(/[{}]/g, "").replace(/\n{3,}/g, "\n\n").trim();
}
function attr(tag, name) {
	return new RegExp(`${name}\\s*=\\s*"([^"]*)"`, "i").exec(tag)?.[1] ?? "";
}
function joinZip(dir, href) {
	const clean = decodeURIComponent(href.split("#")[0]);
	const stack = dir ? dir.split("/").filter(Boolean) : [];
	for (const part of clean.split("/")) if (part === "..") stack.pop();
	else if (part && part !== ".") stack.push(part);
	return stack.join("/");
}
async function readEpub(buf) {
	await loadScript(JSZIP);
	const zip = await window.JSZip.loadAsync(buf);
	const container = await zip.file("META-INF/container.xml")?.async("string");
	if (!container) throw new Error("В EPUB нет META-INF/container.xml.");
	const root = /full-path="([^"]+)"/i.exec(container)?.[1];
	if (!root) throw new Error("В EPUB не найден корень книги.");
	const opf = await zip.file(root)?.async("string");
	if (!opf) throw new Error("Не удалось прочитать оглавление EPUB.");
	const dir = root.split("/").slice(0, -1).join("/");
	const manifest = /* @__PURE__ */ new Map();
	for (const tag of opf.match(/<item\b[^>]*>/gi) || []) {
		const id = attr(tag, "id");
		const href = attr(tag, "href");
		if (id && href) manifest.set(id, href);
	}
	const title = /<dc:title[^>]*>([^<]+)<\/dc:title>/i.exec(opf)?.[1]?.trim() || "Книга EPUB";
	const parts = [];
	for (const tag of opf.match(/<itemref\b[^>]*>/gi) || []) {
		const href = manifest.get(attr(tag, "idref"));
		if (!href) continue;
		const file = zip.file(joinZip(dir, href));
		if (!file) continue;
		const text = htmlToText(await file.async("string"));
		if (text) parts.push(text);
	}
	if (!parts.length) throw new Error("В EPUB не нашлось текстовых глав.");
	return {
		text: parts.join("\n\n"),
		title,
		physicalPages: null
	};
}
function readFb2(xml) {
	const doc = new DOMParser().parseFromString(xml, "application/xml");
	if (doc.querySelector("parsererror")) throw new Error("FB2 повреждён: XML не читается.");
	const nodes = [...doc.getElementsByTagName("*")];
	const title = nodes.find((node) => node.localName === "book-title")?.textContent?.trim() || "Книга FB2";
	const parts = [];
	for (const node of nodes) {
		if (![
			"p",
			"title",
			"subtitle",
			"text-author"
		].includes(node.localName || "")) continue;
		if ([...node.children].some((child) => child.localName === "p")) continue;
		const text = node.textContent?.trim();
		if (text) parts.push(text);
	}
	if (!parts.length) throw new Error("В FB2 нет абзацев.");
	return {
		text: parts.join("\n\n"),
		title,
		physicalPages: null
	};
}
async function readPdf(buf, onProgress, forceOcr = false) {
	await loadScript(PDF);
	const pdfjsLib = window.pdfjsLib;
	pdfjsLib.GlobalWorkerOptions.workerSrc = PDF_WORKER;
	const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
	const parts = [];
	let ocrPages = 0;
	for (let i = 1; i <= pdf.numPages; i++) {
		onProgress(`Читаем PDF, страница ${i} из ${pdf.numPages}`);
		const page = await pdf.getPage(i);
		const text = (await page.getTextContent()).items.map((item) => "str" in item ? item.str : "").join(" ").replace(/\s+/g, " ").trim();
		if (!forceOcr && text.length > 40) {
			parts.push(text);
			continue;
		}
		if (ocrPages >= 6) continue;
		ocrPages += 1;
		onProgress(`Распознаём скан, страница ${i}`);
		const viewport = page.getViewport({ scale: 1.4 });
		const canvas = document.createElement("canvas");
		canvas.width = Math.ceil(viewport.width);
		canvas.height = Math.ceil(viewport.height);
		const ctx = canvas.getContext("2d");
		if (!ctx) continue;
		await page.render({
			canvasContext: ctx,
			viewport
		}).promise;
		const recognized = await ocrImage(canvas);
		if (recognized) parts.push(recognized);
	}
	if (!parts.length) throw new Error("В PDF не нашлось текста. Если это скан, попробуйте фото страницы целиком.");
	return {
		text: parts.join("\n\n"),
		title: "Документ PDF",
		physicalPages: pdf.numPages
	};
}
async function extractFile(file, onProgress, options) {
	if (file.size > 5242880) throw new Error("Файл больше 5 МБ. Открытый перевод принимает файлы до 5 МБ.");
	const name = file.name || "Документ";
	const ext = name.split(".").pop()?.toLowerCase() || "";
	onProgress("Читаем файл");
	if (file.type.startsWith("image/") || [
		"png",
		"jpg",
		"jpeg",
		"webp",
		"gif",
		"bmp",
		"tif",
		"tiff"
	].includes(ext)) {
		onProgress("Распознаём фото страницы");
		const text = await ocrImage(file);
		if (!text) throw new Error("На фото не удалось разобрать текст. Снимите страницу целиком, без сильного наклона.");
		return {
			text,
			title: name.replace(/\.[^.]+$/, ""),
			physicalPages: 1
		};
	}
	if (ext === "txt" || ext === "md" || file.type.startsWith("text/")) {
		const text = (await file.text()).trim();
		if (!text) throw new Error("Файл пустой.");
		return {
			text,
			title: name.replace(/\.[^.]+$/, ""),
			physicalPages: null
		};
	}
	if (ext === "rtf") {
		const text = rtfToText(await file.text());
		if (!text) throw new Error("В RTF не осталось текста.");
		return {
			text,
			title: name.replace(/\.[^.]+$/, ""),
			physicalPages: null
		};
	}
	const buf = await file.arrayBuffer();
	if (ext === "docx") {
		await loadScript(MAMMOTH);
		const text = ((await window.mammoth.extractRawText({ arrayBuffer: buf })).value || "").trim();
		if (!text) throw new Error("В документе Word нет текстового слоя.");
		return {
			text,
			title: name.replace(/\.[^.]+$/, ""),
			physicalPages: null
		};
	}
	if (ext === "fb2") {
		const parsed = readFb2(new TextDecoder("utf-8").decode(buf));
		return {
			...parsed,
			title: parsed.title || name
		};
	}
	if (ext === "epub") return await readEpub(buf);
	if (ext === "pdf" || file.type === "application/pdf") return readPdf(buf, onProgress, Boolean(options?.forceOcr));
	const fallback = new TextDecoder("utf-8", { fatal: false }).decode(buf).trim();
	if (fallback && !fallback.includes("\0")) return {
		text: fallback,
		title: name,
		physicalPages: null
	};
	throw new Error("Этот формат пока не читается. Подойдут TXT, RTF, DOCX, PDF, EPUB, FB2 и фото страницы.");
}
var COST = {
	sniff: 0,
	txt: 1,
	rtf: 2,
	docx: 3,
	fb2: 3,
	epub: 4,
	"pdf-text": 3,
	"pdf-ocr": 8,
	"image-ocr": 7,
	count: 1,
	"open-preview": 2,
	owner: 1
};
function extension(name) {
	return name.split(".").pop()?.toLowerCase() || "";
}
function scoreOf(steps) {
	return steps.reduce((sum, step) => sum + COST[step], 0);
}
function planPath(file) {
	const ext = extension(file.name);
	const steps = ["sniff"];
	if (file.type.startsWith("image/") || [
		"png",
		"jpg",
		"jpeg",
		"webp",
		"gif",
		"bmp",
		"tif",
		"tiff"
	].includes(ext)) steps.push("image-ocr");
	else if (ext === "pdf" || file.type === "application/pdf") steps.push("pdf-text");
	else if (ext === "docx") steps.push("docx");
	else if (ext === "epub") steps.push("epub");
	else if (ext === "fb2") steps.push("fb2");
	else if (ext === "rtf") steps.push("rtf");
	else steps.push("txt");
	steps.push("count", "open-preview", "owner");
	return {
		steps,
		score: scoreOf(steps),
		note: "короткий путь по типу файла"
	};
}
function improvePath(plan, failed) {
	if (failed === "pdf-text" && plan.steps.includes("pdf-text")) {
		const steps = plan.steps.map((step) => step === "pdf-text" ? "pdf-ocr" : step);
		return {
			steps,
			score: scoreOf(steps),
			note: "текстовый слой пуст, путь переложен на распознавание"
		};
	}
	if ((failed === "txt" || failed === "docx") && !plan.steps.includes("image-ocr")) {
		const steps = plan.steps.map((step) => step === failed ? "image-ocr" : step);
		return {
			steps,
			score: scoreOf(steps),
			note: "чтение не удалось, путь переложен на распознавание страницы"
		};
	}
	return null;
}
function pathLabel(plan) {
	return `${plan.steps.join(" → ")} · вес ${plan.score}`;
}
var PREVIEW = 500;
function TranslatorPanel() {
	const setDraft = useMirror((state) => state.setDraft);
	const [tariff, setTariff] = (0, import_react.useState)(defaultTariff());
	const [fx, setFx] = (0, import_react.useState)(defaultFx());
	const [bill, setBill] = (0, import_react.useState)(null);
	const [source, setSource] = (0, import_react.useState)("");
	const [fileName, setFileName] = (0, import_react.useState)("");
	const [physicalPages, setPhysicalPages] = (0, import_react.useState)(null);
	const [path, setPath] = (0, import_react.useState)(null);
	const [srcLang, setSrcLang] = (0, import_react.useState)("auto");
	const [tgtLang, setTgtLang] = (0, import_react.useState)("ru");
	const [preview, setPreview] = (0, import_react.useState)("");
	const [note, setNote] = (0, import_react.useState)("");
	const [error, setError] = (0, import_react.useState)("");
	const [progress, setProgress] = (0, import_react.useState)("");
	const [busy, setBusy] = (0, import_react.useState)(false);
	const [services, setServices] = (0, import_react.useState)(["translate"]);
	const [urgency, setUrgency] = (0, import_react.useState)("normal");
	const [regionId, setRegionId] = (0, import_react.useState)("");
	const [name, setName] = (0, import_react.useState)("");
	const [contact, setContact] = (0, import_react.useState)("");
	const [comment, setComment] = (0, import_react.useState)("");
	const [sent, setSent] = (0, import_react.useState)("");
	const [volume, setVolume] = (0, import_react.useState)({
		chars: 0,
		words: 0
	});
	const sourceRef = (0, import_react.useRef)("");
	(0, import_react.useEffect)(() => {
		loadOffer().then((next) => {
			if (!next) return;
			setTariff(next.tariff);
			setFx(next.fx);
			setRegionId((current) => current || next.tariff.regions[0]?.id || "");
		});
	}, []);
	const counted = volume.chars ? volume : countText(source);
	const region = tariff.regions.find((item) => item.id === regionId) ?? tariff.regions[0];
	const priced = fileQuote(tariff, counted.chars, counted.words, services, urgency, {
		ocr: path?.steps.includes("pdf-ocr") || path?.steps.includes("image-ocr") || false,
		layout: false,
		handwriting: false
	}, region?.id || "", tgtLang);
	const previewCharge = convertQuote(priced.total, priced.currency, fx);
	async function onFile(file) {
		if (!file) return;
		setError("");
		setPreview("");
		setSent("");
		setBusy(true);
		let route = planPath(file);
		setPath(route);
		setProgress(pathLabel(route));
		try {
			if (file.size > 5242880) throw new Error("Файл больше 5 МБ. Открытый перевод принимает файлы до 5 МБ.");
			let extracted = await extractFile(file, setProgress, { forceOcr: route.steps.includes("pdf-ocr") });
			if (route.steps.includes("pdf-text") && extracted.text.trim().length < 40) {
				const next = improvePath(route, "pdf-text");
				if (next) {
					route = next;
					setPath(route);
					extracted = await extractFile(file, setProgress, { forceOcr: true });
				}
			}
			setSource(extracted.text);
			sourceRef.current = extracted.text;
			holdSource(extracted.text);
			setFileName(extracted.title || file.name);
			setPhysicalPages(extracted.physicalPages);
			const volumeNow = countText(extracted.text);
			setVolume(volumeNow);
			setDraft({
				chars: volumeNow.chars,
				words: volumeNow.words,
				name: extracted.title || file.name,
				physicalPages: extracted.physicalPages
			});
		} catch (reason) {
			if (file.size > 5242880) {
				setSource("");
				sourceRef.current = "";
				setVolume({
					chars: 0,
					words: 0
				});
				setError("Файл больше 5 МБ. Открытый перевод принимает файлы до 5 МБ.");
				return;
			}
			const next = improvePath(route, route.steps[1] || "txt");
			if (next && file.type.startsWith("image/") === false) try {
				setPath(next);
				const extracted = await extractFile(file, setProgress, { forceOcr: true });
				setSource(extracted.text);
				sourceRef.current = extracted.text;
				holdSource(extracted.text);
				setFileName(extracted.title || file.name);
				setPhysicalPages(extracted.physicalPages);
				const volumeNow = countText(extracted.text);
				setVolume(volumeNow);
				setDraft({
					chars: volumeNow.chars,
					words: volumeNow.words,
					name: file.name,
					physicalPages: extracted.physicalPages
				});
				setBusy(false);
				setProgress("");
				return;
			} catch {}
			setSource("");
			sourceRef.current = "";
			setVolume({
				chars: 0,
				words: 0
			});
			setError(reason instanceof Error ? reason.message : "Не удалось прочитать файл.");
		} finally {
			setBusy(false);
			setProgress("");
		}
	}
	async function translate() {
		setError("");
		setNote("");
		setSent("");
		const text = sourceRef.current || source;
		if (!text.trim()) {
			setError("Сначала загрузите файл до 5 МБ.");
			return;
		}
		const volumeNow = countText(text);
		setBusy(true);
		try {
			const translated = await translateDocument(text, srcLang, tgtLang, [], [], setProgress);
			setPreview(translated.preview);
			const stats = memoStats();
			await sendToOwner({
				kind: "open",
				fileName,
				chars: volumeNow.chars,
				words: volumeNow.words,
				standardPages: (volumeNow.chars / 1800).toFixed(2),
				physicalPages,
				srcLang: translated.srcLang,
				tgtLang,
				name: "",
				contact: "",
				comment: "",
				total: priced.total,
				currency: priced.currency,
				symbol: priced.symbol,
				preview: translated.preview,
				sourceText: text,
				fullText: translated.text,
				path: path ? pathLabel(path) : ""
			});
			const freed = memoCompact();
			setSource("");
			setNote(`Открыто ${PREVIEW} знаков. Полный перевод передан владельцу. Мемо освободило ${freed.toLocaleString("ru-RU")} знаков, в памяти осталось ${stats.entries} фрагментов. Google Переводчик ещё не подключён.`);
		} catch (reason) {
			setError(reason instanceof Error ? reason.message : "Перевод не удался.");
		} finally {
			setBusy(false);
			setProgress("");
		}
	}
	function toggle(service) {
		setServices((current) => {
			const next = current.includes(service) ? current.filter((item) => item !== service) : [...current, service];
			return next.length ? next : current;
		});
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "grid gap-5",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "card p-4 sm:p-5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-paper px-3 text-center",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "file",
								className: "sr-only",
								accept: ".txt,.md,.rtf,.docx,.pdf,.epub,.fb2,.png,.jpg,.jpeg,.webp,.gif,.bmp,.tif,.tiff,image/*,application/pdf",
								onChange: (event) => {
									onFile(event.target.files?.[0] ?? null);
									event.target.value = "";
								}
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-semibold",
								children: "Файл до 5 МБ"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "mt-1 text-sm text-muted",
								children: "TXT, RTF, Word, PDF, EPUB, FB2 или фото страницы"
							})
						]
					}),
					fileName ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "mt-3 text-sm",
						children: ["Файл: ", fileName]
					}) : null,
					path ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "mt-2 text-sm text-muted",
						children: [
							"Графит: ",
							path.note,
							". ",
							pathLabel(path)
						]
					}) : null,
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						className: "mt-4 font-display text-2xl",
						children: "Счётчик файла"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dl", {
						className: "mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-xl bg-paper px-3 py-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", {
									className: "text-muted",
									children: "Знаки"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
									className: "font-semibold",
									children: counted.chars.toLocaleString("ru-RU")
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-xl bg-paper px-3 py-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", {
									className: "text-muted",
									children: "Слова"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
									className: "font-semibold",
									children: counted.words.toLocaleString("ru-RU")
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-xl bg-paper px-3 py-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", {
									className: "text-muted",
									children: "Стр. 1800"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
									className: "font-semibold",
									children: (counted.chars / 1800).toLocaleString("ru-RU", { maximumFractionDigits: 2 })
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-xl bg-paper px-3 py-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", {
									className: "text-muted",
									children: "Страницы файла"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
									className: "font-semibold",
									children: physicalPages ?? "нет в файле"
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-2 text-sm text-muted",
						children: "Счётчик берёт только этот файл, не набор текста вручную."
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-4 grid gap-3 sm:grid-cols-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "field",
							children: ["С языка", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
								value: srcLang,
								onChange: (event) => setSrcLang(event.target.value),
								children: LANGS.map((lang) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: lang.id,
									children: lang.label
								}, lang.id))
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "field",
							children: ["На язык", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
								value: tgtLang,
								onChange: (event) => setTgtLang(event.target.value),
								children: LANGS.filter((lang) => lang.id !== "auto").map((lang) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: lang.id,
									children: lang.label
								}, lang.id))
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "btn btn-primary mt-4",
						disabled: busy || !source,
						onClick: () => void translate(),
						children: busy ? progress || "Считаем путь…" : "Открытый перевод"
					}),
					error ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-3 text-sm text-pistachio",
						role: "alert",
						children: error
					}) : null
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "card p-4 sm:p-5",
				"aria-live": "polite",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						className: "font-display text-2xl",
						children: "Открытый фрагмент"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "mt-1 text-sm text-muted",
						children: [
							"Канал «",
							engines.open.label,
							"» показывает начало. Весь перевод остаётся у владельца. ",
							engines.google.label,
							" пока не подключён."
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-3 min-h-28 whitespace-pre-wrap rounded-2xl bg-paper p-3 leading-relaxed",
						children: [preview || "После файла здесь будет только начало перевода.", preview && source === "" ? "…" : ""]
					}),
					note ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-3 text-sm text-muted",
						children: note
					}) : null
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				id: "paid",
				className: "card p-4 sm:p-5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						className: "font-display text-2xl",
						children: "Платная заявка"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-1 text-sm text-muted",
						children: "Ставку назначил владелец. Сумма считается по страницам и объёму этого файла и уходит в его кабинет."
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-3 flex flex-wrap gap-2",
						children: [
							tariff.regions.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								className: item.id === region?.id ? "btn btn-primary" : "btn btn-ghost",
								onClick: () => setRegionId(item.id),
								children: item.label
							}, item.id)),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								className: services.includes("translate") ? "btn btn-primary" : "btn btn-ghost",
								onClick: () => toggle("translate"),
								children: "Перевод"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								className: services.includes("convert") ? "btn btn-primary" : "btn btn-ghost",
								onClick: () => toggle("convert"),
								children: "Конвертация"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								className: services.includes("edit") ? "btn btn-primary" : "btn btn-ghost",
								onClick: () => toggle("edit"),
								children: "Редактура"
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "field mt-3 max-w-xs",
						children: ["Срок", /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
							value: urgency,
							onChange: (event) => setUrgency(event.target.value),
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "normal",
									children: "Обычный"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "urgent",
									children: "Срочно"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "express",
									children: "Экспресс"
								})
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-4 font-display text-4xl",
						children: counted.chars ? money(priced.total, priced.symbol) : "Нет файла"
					}),
					counted.chars ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-1 text-sm text-muted",
						children: previewCharge.rate ? `${usdLabel(previewCharge.usd)} по курсу бюро` : `Нет курса для ${priced.currency || "этой валюты"}. Оплата будет остановлена.`
					}) : null,
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						className: "mt-4 grid gap-3 sm:grid-cols-2",
						onSubmit: (event) => {
							event.preventDefault();
							if (!volume.chars) {
								setSent("Сначала загрузите файл: заявка считается только по нему.");
								return;
							}
							if (bill) return;
							const text = sourceRef.current || readSource() || source;
							if (!name.trim() || !contact.trim()) {
								setSent("Нужны имя и контакт.");
								return;
							}
							const quoteNow = fileQuote(tariff, volume.chars, volume.words, services, urgency, {
								ocr: path?.steps.includes("pdf-ocr") || path?.steps.includes("image-ocr") || false,
								layout: false,
								handwriting: false
							}, region?.id || "", tgtLang);
							const chargeNow = convertQuote(quoteNow.total, quoteNow.currency, fx);
							if (!chargeNow.rate || chargeNow.local <= 0) {
								setSent(chargeNow.rate ? "Сумма нулевая. Оплата не открыта." : `Нет курса для ${quoteNow.currency || "этой валюты"}. Оплата не открыта, заявка не создана.`);
								return;
							}
							sendToOwner({
								kind: "paid",
								fileName,
								chars: volume.chars,
								words: volume.words,
								standardPages: (volume.chars / 1800).toFixed(2),
								physicalPages,
								srcLang,
								tgtLang,
								name: name.trim(),
								contact: contact.trim(),
								comment: comment.trim(),
								total: quoteNow.total,
								currency: quoteNow.currency,
								symbol: quoteNow.symbol,
								preview: preview.slice(0, 500),
								sourceText: text,
								fullText: "",
								path: path ? pathLabel(path) : ""
							}).then((saved) => {
								setBill(saved);
								setSent(saved.rate ? "" : "Заявка сохранена, но курс не задан — оплата будет остановлена.");
							}).catch((reason) => setSent(reason instanceof Error ? reason.message : "Заявку не удалось отправить."));
						},
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "field",
								children: ["Имя", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									value: name,
									onChange: (event) => setName(event.target.value),
									required: true
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "field",
								children: ["Почта или Telegram", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									value: contact,
									onChange: (event) => setContact(event.target.value),
									required: true
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "field sm:col-span-2",
								children: ["Комментарий", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
									value: comment,
									onChange: (event) => setComment(event.target.value)
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "submit",
								className: "btn btn-primary sm:col-span-2",
								disabled: Boolean(bill),
								children: bill ? "Заявка ждёт оплату" : "К оплате"
							})
						]
					}),
					bill ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PaySheet, {
						id: bill.id,
						token: bill.token,
						symbol: bill.symbol,
						charge: {
							usd: bill.usd,
							local: bill.local,
							rate: bill.rate,
							currency: bill.currency
						},
						onPaid: () => {
							memoCompact();
							setSource("");
							sourceRef.current = "";
							setVolume({
								chars: 0,
								words: 0
							});
							setBill(null);
							setComment("");
							setSent("Оплата зафиксирована. Файл и заявка у владельца. Деньги повторно не списываются.");
						}
					}) : null,
					sent ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "pay-alert mt-3",
						role: "alert",
						children: sent
					}) : null
				]
			})
		]
	});
}
function Home() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Shell, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "shell",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "grid items-end gap-6 pb-8 lg:grid-cols-[1.3fr_0.7fr]",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-sm font-semibold tracking-wide text-pistachio",
					children: "Бюро тихих документов"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					className: "mt-2 max-w-xl font-display text-4xl leading-tight sm:text-5xl",
					children: "Сначала прочитать лист, потом назвать цену"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-4 max-w-xl text-lg text-muted",
					children: "Файл до 5 МБ читается здесь. Счётчик берёт только его страницы и объём. Открытый перевод показывает начало, весь текст уходит владельцу."
				})
			] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("aside", {
				className: "card p-5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "font-display text-2xl",
						children: "Три хода"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("ol", {
						className: "mt-3 grid gap-2 text-sm",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: "1. Файл до 5 МБ. Счётчик считает только его." }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: "2. Мемо держит повтор фрагмента и отпускает длинный текст после передачи." }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: "3. Графит выбирает путь чтения и меняет его, если слой пуст." })
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
						href: "#paid",
						className: "btn btn-primary mt-4",
						children: "Платная заявка"
					})
				]
			})]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClientOnly, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TranslatorPanel, {}) })]
	}) });
}
//#endregion
export { Home as component };
