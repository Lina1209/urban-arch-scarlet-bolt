import { j as quote, k as normalizeFx, n as PayError, v as explainPayError } from "./studio.server-BryFCrWZ.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/publish-CZHZ6ERa.js
async function loadOffer() {
	let response;
	try {
		response = await fetch("/api/public/tariff");
	} catch {
		return null;
	}
	if (!response.ok) return null;
	const data = await response.json().catch(() => null);
	if (!data?.tariff) return null;
	return {
		tariff: data.tariff,
		fx: normalizeFx(data.fx)
	};
}
async function loadTariff() {
	return (await loadOffer())?.tariff ?? null;
}
async function sendToOwner(body) {
	let response;
	try {
		response = await fetch("/api/public/intake", {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Accept: "application/json"
			},
			body: JSON.stringify(body)
		});
	} catch {
		throw new Error("Нет связи. Заявка не ушла, повторите.");
	}
	const data = await response.json().catch(() => ({}));
	if (!response.ok || !data.ok || !data.id || !data.token) throw new Error(data.error || "Не удалось передать текст владельцу.");
	return {
		ok: true,
		id: data.id,
		token: data.token,
		usd: Number(data.usd) || 0,
		local: Number(data.local) || 0,
		rate: Number(data.rate) || 0,
		currency: String(data.currency || ""),
		symbol: String(data.symbol || "")
	};
}
async function payOrder(body) {
	return postPay(body);
}
async function notePayFailure(id, token, note) {
	try {
		await postPay({
			phase: "fail",
			id,
			token,
			note
		});
	} catch {}
}
async function postPay(body) {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), 2e4);
	try {
		const response = await fetch("/api/public/pay", {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Accept: "application/json"
			},
			body: JSON.stringify(body),
			signal: controller.signal
		});
		const data = await response.json().catch(() => ({}));
		if (!response.ok || !data.ok) throw new PayError(data.code || "server", data.error || "Оплата не прошла. Заявка сохранена, повторите.");
		return data;
	} catch (error) {
		if (error instanceof PayError) throw error;
		throw explainPayError(error).code === "cancelled" ? new PayError("network", "Сервер не ответил. Заявка сохранена, оплата не списана.") : new PayError("network", explainPayError(error).message);
	} finally {
		clearTimeout(timer);
	}
}
function fileQuote(tariff, chars, words, services, urgency, extras, regionId, lang) {
	const input = {
		regionId,
		services,
		urgency,
		lang,
		chars,
		words,
		...extras
	};
	return quote(tariff, input);
}
//#endregion
export { payOrder as a, notePayFailure as i, loadOffer as n, sendToOwner as o, loadTariff as r, fileQuote as t };
