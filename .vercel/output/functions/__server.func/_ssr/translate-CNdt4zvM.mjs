//#region node_modules/.nitro/vite/services/ssr/assets/translate-CNdt4zvM.js
var BUDGET = 15e5;
var segments = /* @__PURE__ */ new Map();
var resident = 0;
var hits = 0;
var saved = 0;
var sourceHold = "";
function evict(need) {
	for (const [key, entry] of segments) {
		if (resident + need <= BUDGET) break;
		segments.delete(key);
		resident -= entry.bytes;
	}
}
function memoRecall(key) {
	const entry = segments.get(key);
	if (!entry) return null;
	segments.delete(key);
	segments.set(key, entry);
	hits += 1;
	saved += entry.bytes;
	return entry.value;
}
function memoRemember(key, value) {
	const compact = value.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n");
	if (compact.length > BUDGET / 2) return compact;
	const prev = segments.get(key);
	if (prev) {
		segments.delete(key);
		resident -= prev.bytes;
	}
	evict(compact.length);
	segments.set(key, {
		value: compact,
		bytes: compact.length
	});
	resident += compact.length;
	return compact;
}
function holdSource(text) {
	sourceHold = text;
}
function readSource() {
	return sourceHold;
}
function memoCompact() {
	let freed = sourceHold.length;
	sourceHold = "";
	for (const [key, entry] of segments) if (entry.bytes > 2e4) {
		segments.delete(key);
		resident -= entry.bytes;
		freed += entry.bytes;
	}
	return freed;
}
function memoStats() {
	return {
		hits,
		saved,
		resident,
		entries: segments.size,
		held: sourceHold.length
	};
}
var CHUNK = 450;
function detectLang(text) {
	const sample = text.slice(0, 4e3);
	const cyr = (sample.match(/[А-Яа-яЁёӘәІіҢңҒғҮүҰұҚқӨөҺһ]/g) || []).length;
	const lat = (sample.match(/[A-Za-z]/g) || []).length;
	if (cyr >= lat && cyr > 0) return "ru";
	if (lat > 0) return "en";
	return "ru";
}
function normalizeSegment(text) {
	return text.replace(/\s+/g, " ").trim();
}
function escapeReg(value) {
	return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function applyGlossary(source, translated, glossary) {
	let out = translated;
	for (const entry of glossary) {
		const term = entry.source.trim();
		const target = entry.target.trim();
		if (!term || !target) continue;
		if (!source.toLowerCase().includes(term.toLowerCase())) continue;
		out = out.replace(new RegExp(escapeReg(term), "gi"), target);
	}
	return out;
}
function splitForMemory(text) {
	const parts = text.split(/\n+/).map((part) => part.trim()).filter(Boolean);
	const chunks = [];
	let buf = "";
	const flush = () => {
		if (buf.trim()) chunks.push(buf.trim());
		buf = "";
	};
	for (const part of parts) {
		if (part.length > CHUNK) {
			flush();
			let rest = part;
			while (rest.length > CHUNK) {
				let cut = rest.lastIndexOf(" ", CHUNK);
				if (cut < CHUNK * .5) cut = CHUNK;
				chunks.push(rest.slice(0, cut).trim());
				rest = rest.slice(cut).trim();
			}
			if (rest) chunks.push(rest);
			continue;
		}
		const next = buf ? `${buf}\n${part}` : part;
		if (next.length > CHUNK) {
			flush();
			buf = part;
		} else buf = next;
	}
	flush();
	return chunks;
}
var engines = {
	open: {
		id: "open",
		label: "Открытый канал",
		ready: true
	},
	google: {
		id: "google",
		label: "Google Переводчик",
		ready: false
	}
};
async function myMemory(text, source, target) {
	const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(`${source}|${target}`)}`;
	let response;
	try {
		response = await fetch(url);
	} catch {
		throw new Error("Не удалось связаться с открытым каналом перевода. Проверьте сеть и повторите.");
	}
	if (!response.ok) throw new Error("Открытый канал перевода сейчас не отвечает. Попробуйте ещё раз.");
	const data = await response.json();
	const translated = String(data.responseData?.translatedText ?? "");
	if (!translated || /MYMEMORY WARNING/i.test(translated) || data.quotaFinished || data.responseStatus === 429) throw new Error("Открытый канал на сегодня исчерпан или фрагмент слишком велик. Полный перевод можно оставить владельцу.");
	return translated;
}
async function translateChunk(text, source, target) {
	if (engines.google.ready) throw new Error("Канал Google Переводчика ещё не подключён владельцем.");
	return myMemory(text, source, target);
}
var PREVIEW = 500;
async function translateDocument(text, source, target, memory, glossary, onProgress) {
	const src = source === "auto" ? detectLang(text) : source;
	if (src === target) return {
		text,
		preview: text.slice(0, PREVIEW),
		fromMemory: 0,
		truncated: false,
		learned: [],
		srcLang: src,
		memo: memoStats()
	};
	for (const pair of memory) if (pair.srcLang === src && pair.tgtLang === target) memoRemember(`${src}|${target}|${normalizeSegment(pair.source)}`, pair.target);
	const all = splitForMemory(text);
	if (!all.length) throw new Error("В документе нет текста для перевода.");
	const chunks = all.slice(0, 36);
	const out = [];
	const learned = [];
	let fromMemory = 0;
	for (let i = 0; i < chunks.length; i++) {
		onProgress(`Мемо держит фрагмент ${i + 1} из ${chunks.length}`);
		const key = normalizeSegment(chunks[i]);
		const cacheKey = `${src}|${target}|${key}`;
		const hit = memoRecall(cacheKey);
		if (hit) {
			out.push(applyGlossary(key, hit, glossary));
			fromMemory += 1;
			continue;
		}
		const raw = memoRemember(cacheKey, applyGlossary(key, await translateChunk(key, src, target), glossary));
		out.push(raw);
		learned.push({
			source: key,
			target: raw
		});
		if (i < chunks.length - 1) await new Promise((resolve) => setTimeout(resolve, 280));
	}
	onProgress("Открытый фрагмент готов, полный текст уходит владельцу");
	const translated = out.join("\n\n");
	return {
		text: translated,
		preview: translated.slice(0, PREVIEW),
		fromMemory,
		truncated: all.length > chunks.length,
		learned,
		srcLang: src,
		memo: memoStats()
	};
}
//#endregion
export { readSource as a, memoStats as i, holdSource as n, translateDocument as o, memoCompact as r, engines as t };
