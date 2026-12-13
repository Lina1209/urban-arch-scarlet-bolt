import { o as __toESM } from "../_runtime.mjs";
import { L as uid, O as normalize, b as freshData, c as blankRegion, g as defaultTariff } from "./studio.server-BryFCrWZ.mjs";
import { S as require_jsx_runtime, Y as require_react, b as Link, p as useRouterState } from "../_libs/@tanstack/react-router+[...].mjs";
import { a as getServerFnById, i as TSS_SERVER_FUNCTION, r as createServerFn } from "./ssr.mjs";
import { i as signOut, t as authClient } from "./client-1vAx-gM_.mjs";
import { a as hasGateSessionMarker } from "./server-7NQnR4eC.mjs";
import { t as authMiddleware } from "./middleware-BWPM3TUB.mjs";
import { t as create } from "../_libs/zustand.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/shell-CgPglsLI.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var createSsrRpc = (functionId) => {
	const url = "/_serverFn/" + functionId;
	const serverFnMeta = { id: functionId };
	const fn = async (...args) => {
		return (await getServerFnById(functionId, { origin: "server" }))(...args);
	};
	return Object.assign(fn, {
		url,
		serverFnMeta,
		[TSS_SERVER_FUNCTION]: true
	});
};
var pullState = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("f819b1159a50786fdd40f40972a113ba9ab222e9d4cab07993db3d0f1ec232fb"));
var pushState = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => {
	if (!input || typeof input.payload !== "string" || typeof input.updatedAt !== "number") throw new Error("Некорректный кабинет");
	if (input.payload.length > 16e5) throw new Error("Кабинет слишком большой для сохранения");
	return input;
}).handler(createSsrRpc("76d6d635539ac8b00d827def4a3d671fb7b6db7a834b8110e3c72a8ff7254e1c"));
var ownerDesk = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("95cd1b7d918e9a80b4408e8dfcb7b525dc0296062702e953c7de062ecaecd63f"));
var saveStudioTariff = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((tariff) => {
	if (!tariff || !Array.isArray(tariff.regions)) throw new Error("Некорректный тариф");
	return tariff;
}).handler(createSsrRpc("8c8fcc7f55ad00380f4622baaddb56b306936b42e5cfa95d0c6a1ec73c009a81"));
var updateIntakeStatus = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => {
	if (!input?.id || !input.status) throw new Error("Некорректная заявка");
	return input;
}).handler(createSsrRpc("0e1e24ec05f0d7cd4fd4182ba23114a545f9ad599df8614e4574e9825dca1e10"));
var KEY = "mirror-info-v1";
var remoteOn = false;
var timer = null;
var pushing = false;
var queued = false;
function pick(state) {
	return {
		updatedAt: state.updatedAt,
		freeUsed: state.freeUsed,
		tariff: state.tariff,
		orders: state.orders,
		jobs: state.jobs,
		memos: state.memos,
		glossary: state.glossary,
		memory: state.memory,
		books: state.books,
		marks: state.marks,
		bookmarks: state.bookmarks,
		reader: state.reader,
		draft: state.draft
	};
}
function saveLocal(data) {
	try {
		localStorage.setItem(KEY, JSON.stringify(data));
	} catch {}
}
function loadLocal() {
	try {
		const raw = localStorage.getItem(KEY);
		if (!raw) return freshData();
		return normalize(JSON.parse(raw));
	} catch {
		return freshData();
	}
}
async function pushNow() {
	if (!remoteOn) return;
	if (pushing) {
		queued = true;
		return;
	}
	pushing = true;
	const snapshot = pick(useMirror.getState());
	try {
		const saved = await pushState({ data: {
			payload: JSON.stringify(snapshot),
			updatedAt: snapshot.updatedAt
		} });
		const current = useMirror.getState();
		if (saved && current.updatedAt === snapshot.updatedAt) {
			const next = normalize(JSON.parse(saved.payload));
			next.updatedAt = saved.updatedAt;
			saveLocal(next);
			useMirror.setState({
				...next,
				hydrated: true,
				remote: "saved",
				syncError: ""
			});
		} else {
			useMirror.setState({
				remote: "saved",
				syncError: ""
			});
			queued = true;
		}
	} catch {
		useMirror.setState({
			remote: "error",
			syncError: "Не удалось сохранить кабинет в аккаунт. Записи остались в этом браузере."
		});
	} finally {
		pushing = false;
		if (queued) {
			queued = false;
			pushNow();
		}
	}
}
function schedule() {
	if (!remoteOn) return;
	if (timer) window.clearTimeout(timer);
	timer = window.setTimeout(() => {
		timer = null;
		pushNow();
	}, 700);
}
function setRemote(on) {
	remoteOn = on;
}
async function pullAndMerge() {
	remoteOn = true;
	const remote = await pullState();
	const local = pick(useMirror.getState());
	if (!remote) {
		await pushNow();
		return;
	}
	if (remote.updatedAt > local.updatedAt) {
		const next = normalize(JSON.parse(remote.payload));
		next.updatedAt = remote.updatedAt;
		useMirror.getState().replaceAll(next);
		useMirror.setState({
			remote: "saved",
			syncError: ""
		});
		return;
	}
	await pushNow();
}
function commit(mutator) {
	const next = mutator(pick(useMirror.getState()));
	next.updatedAt = Date.now();
	saveLocal(next);
	useMirror.setState({
		...next,
		remote: remoteOn ? "local" : "local"
	});
	schedule();
}
var useMirror = create((set, get) => ({
	...freshData(),
	hydrated: false,
	syncError: "",
	remote: "local",
	hydrate: () => {
		if (get().hydrated) return;
		set({
			...loadLocal(),
			hydrated: true
		});
	},
	replaceAll: (data) => {
		const next = normalize(data);
		saveLocal(next);
		set({
			...next,
			hydrated: true
		});
	},
	setTariff: (tariff) => commit((data) => ({
		...data,
		tariff
	})),
	resetTariff: () => commit((data) => ({
		...data,
		tariff: defaultTariff()
	})),
	addRegion: () => commit((data) => ({
		...data,
		tariff: {
			...data.tariff,
			regions: [...data.tariff.regions, blankRegion()]
		}
	})),
	setDraft: (draft) => commit((data) => ({
		...data,
		draft
	})),
	recordTranslation: (job, srcLang, tgtLang, pairs) => commit((data) => {
		const memory = [...data.memory];
		for (const pair of pairs) {
			const key = pair.source.replace(/\s+/g, " ").trim();
			const index = memory.findIndex((item) => item.srcLang === srcLang && item.tgtLang === tgtLang && item.source.replace(/\s+/g, " ").trim() === key);
			if (index >= 0) {
				const prev = memory[index];
				memory[index] = {
					...prev,
					target: pair.target,
					uses: prev.uses + 1,
					updatedAt: Date.now()
				};
			} else memory.unshift({
				id: uid(),
				srcLang,
				tgtLang,
				source: pair.source,
				target: pair.target,
				uses: 1,
				updatedAt: Date.now()
			});
		}
		return {
			...data,
			freeUsed: data.freeUsed + 1,
			jobs: [job, ...data.jobs].slice(0, 60),
			memory: memory.slice(0, 400)
		};
	}),
	addOrder: (order) => commit((data) => ({
		...data,
		orders: [order, ...data.orders].slice(0, 100)
	})),
	setOrderStatus: (id, status) => commit((data) => ({
		...data,
		orders: data.orders.map((order) => order.id === id ? {
			...order,
			status
		} : order)
	})),
	removeOrder: (id) => commit((data) => ({
		...data,
		orders: data.orders.filter((order) => order.id !== id)
	})),
	addMemo: (memo) => commit((data) => ({
		...data,
		memos: [{
			id: uid(),
			createdAt: Date.now(),
			title: memo.title.trim(),
			body: memo.body.trim()
		}, ...data.memos].slice(0, 100)
	})),
	removeMemo: (id) => commit((data) => ({
		...data,
		memos: data.memos.filter((memo) => memo.id !== id)
	})),
	addGlossary: (entry) => commit((data) => ({
		...data,
		glossary: [{
			id: uid(),
			source: entry.source.trim(),
			target: entry.target.trim(),
			note: entry.note.trim()
		}, ...data.glossary].slice(0, 200)
	})),
	removeGlossary: (id) => commit((data) => ({
		...data,
		glossary: data.glossary.filter((entry) => entry.id !== id)
	})),
	removeMemory: (id) => commit((data) => ({
		...data,
		memory: data.memory.filter((item) => item.id !== id)
	})),
	addBook: (book) => {
		const id = uid();
		commit((data) => ({
			...data,
			books: [{
				id,
				createdAt: Date.now(),
				title: book.title.trim() || "Без названия",
				text: book.text,
				origin: book.origin,
				page: 0
			}, ...data.books].slice(0, 30)
		}));
		return id;
	},
	removeBook: (id) => commit((data) => ({
		...data,
		books: data.books.filter((book) => book.id !== id),
		marks: data.marks.filter((mark) => mark.bookId !== id),
		bookmarks: data.bookmarks.filter((mark) => mark.bookId !== id)
	})),
	setBookPage: (id, page) => commit((data) => ({
		...data,
		books: data.books.map((book) => book.id === id ? {
			...book,
			page
		} : book)
	})),
	addMark: (mark) => commit((data) => ({
		...data,
		marks: [{
			id: uid(),
			createdAt: Date.now(),
			...mark
		}, ...data.marks].slice(0, 300)
	})),
	removeMark: (id) => commit((data) => ({
		...data,
		marks: data.marks.filter((mark) => mark.id !== id)
	})),
	toggleBookmark: (bookId, page) => commit((data) => {
		const exists = data.bookmarks.some((item) => item.bookId === bookId && item.page === page);
		return {
			...data,
			bookmarks: exists ? data.bookmarks.filter((item) => !(item.bookId === bookId && item.page === page)) : [{
				bookId,
				page
			}, ...data.bookmarks].slice(0, 200)
		};
	}),
	setReader: (patch) => commit((data) => ({
		...data,
		reader: {
			...data.reader,
			...patch
		}
	})),
	flush: async () => {
		if (timer) {
			window.clearTimeout(timer);
			timer = null;
		}
		await pushNow();
	}
}));
function updateRegion(tariff, id, patch) {
	return {
		...tariff,
		regions: tariff.regions.map((region) => region.id === id ? patch(region) : region)
	};
}
/**
* Current user + loading state. Same behavior in live preview and when deployed:
*   - Auth enabled -> the real signed-in user; `user` is `null` while
*                            the session resolves (`isPending: true`) and when
*                            signed out (`isPending: false`). Session comes from
*                            Better Auth `useSession()` → `/api/auth/get-session`
*                            (cookie when deployed; bearer in live preview).
*   - Auth disabled (`VITE_AUTH_ENABLED=false`) -> `DEV_USER`, never pending.
*
* Protect a route by waiting out `isPending` before acting on `user` —
* redirecting on `user: null` alone bounces signed-in visitors to sign-in on
* every hard reload:
*
*   import { RedirectToSignIn } from "@/lib/auth/gates";
*   const { user, isPending } = useCurrentUserState();
*   if (isPending) return null;              // still resolving — don't redirect yet
*   if (!user) return <RedirectToSignIn />;  // definitely signed out
*
* `authEnabled` is a module-level constant fixed at load, so the guarded hook
* call keeps a stable hook order across every render of a given component.
*/
function useCurrentUserState() {
	return useSessionUserState();
}
function useSessionUserState() {
	const { data, isPending } = authClient.useSession();
	const id = data?.user.id;
	const displayName = data?.user.name ?? null;
	const primaryEmail = data?.user.email ?? null;
	const profileImageUrl = data?.user.image ?? null;
	const user = (0, import_react.useMemo)(() => id ? {
		id,
		displayName,
		primaryEmail,
		profileImageUrl,
		isDevFallback: false
	} : null, [
		id,
		displayName,
		primaryEmail,
		profileImageUrl
	]);
	return (0, import_react.useMemo)(() => ({
		user,
		isPending
	}), [user, isPending]);
}
/**
* Convenience view of `useCurrentUserState().user` for display (e.g.
* `user?.displayName ?? "Guest"`). NOTE: `null` means *loading OR signed out* —
* for redirects/guards use `useCurrentUserState()` and check `isPending`.
*/
function useCurrentUser() {
	return useCurrentUserState().user;
}
var subscribeToNothing = () => () => {};
var noGateSessionOnServer = () => false;
/** Render children only when a user is present (real session, or the disabled-auth dev user). */
function SignedIn({ children }) {
	const { user } = useCurrentUserState();
	return user ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_jsx_runtime.Fragment, { children }) : null;
}
/**
* Render children only once we KNOW the visitor is signed out (`isPending` has
* cleared and there is no user). Hidden while the session is still loading.
*/
function SignedOut({ children }) {
	const { user, isPending } = useCurrentUserState();
	if (isPending || user) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_jsx_runtime.Fragment, { children });
}
/**
* Minimal signed-in identity chip + sign-out. Restyle freely (see the
* `design-ui` skill). Sign-out is only shown when auth is enabled (the
* disabled-auth dev user has nothing to sign out of) and the session is not
* gate-materialized — behind the gate the next request signs the viewer
* straight back in, so a sign-out control there is a broken loop.
*/
function UserButton() {
	const user = useCurrentUser();
	const [signingOut, setSigningOut] = (0, import_react.useState)(false);
	const gateSession = (0, import_react.useSyncExternalStore)(subscribeToNothing, hasGateSessionMarker, noGateSessionOnServer);
	if (!user) return null;
	const label = user.displayName ?? user.primaryEmail ?? "Account";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex items-center gap-2",
		children: [
			user.profileImageUrl ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
				src: user.profileImageUrl,
				alt: "",
				className: "h-8 w-8 rounded-full object-cover"
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "grid h-8 w-8 place-items-center rounded-full bg-black/10 text-sm font-medium dark:bg-white/20",
				children: label.charAt(0).toUpperCase()
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "text-sm font-medium",
				children: label
			}),
			!gateSession && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				disabled: signingOut,
				onClick: () => {
					setSigningOut(true);
					signOut().catch(() => setSigningOut(false));
				},
				className: "cursor-pointer text-sm underline-offset-4 opacity-70 hover:underline disabled:cursor-wait disabled:no-underline",
				children: signingOut ? "Signing out…" : "Sign out"
			})
		]
	});
}
var LINKS = [
	{
		to: "/",
		label: "Перевод"
	},
	{
		to: "/reader",
		label: "Читалка"
	},
	{
		to: "/price",
		label: "Расчёт"
	},
	{
		to: "/cabinet",
		label: "Кабинет"
	}
];
function Mark() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
		viewBox: "0 0 32 32",
		className: "h-9 w-9 shrink-0",
		"aria-hidden": true,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "3.5",
				y: "5",
				width: "16",
				height: "22",
				rx: "1.6",
				className: "fill-sheet stroke-pistachio",
				strokeWidth: "1.4"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "12",
				y: "5",
				width: "16.5",
				height: "22",
				rx: "1.6",
				className: "fill-pistachio-soft stroke-ink",
				strokeWidth: "1.4"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M15 21.5h9",
				className: "stroke-graphite",
				strokeWidth: "1.7",
				strokeLinecap: "round"
			})
		]
	});
}
function ClientOnly({ children, fallback }) {
	const hydrate = useMirror((state) => state.hydrate);
	const hydrated = useMirror((state) => state.hydrated);
	(0, import_react.useEffect)(() => {
		hydrate();
	}, [hydrate]);
	if (!hydrated) return fallback ?? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "text-muted",
		children: "Открываем мастерскую…"
	});
	return children;
}
function Shell({ children }) {
	const pathname = useRouterState({ select: (state) => state.location.pathname });
	const { user, isPending } = useCurrentUserState();
	(0, import_react.useEffect)(() => {
		if (isPending) return;
		setRemote(Boolean(user));
		if (!user) return;
		pullAndMerge().catch(() => {
			useMirror.setState({
				remote: "error",
				syncError: "Аккаунт пока не ответил. Кабинет работает в этом браузере."
			});
		});
	}, [isPending, user?.id]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex min-h-screen flex-col",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("header", {
				className: "sticky top-0 z-20 border-b border-line bg-paper/95 backdrop-blur",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "shell flex flex-wrap items-center gap-x-4 gap-y-2 py-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
							to: "/",
							className: "flex items-center gap-2 text-ink no-underline",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mark, {}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "block font-display text-xl leading-none",
								children: "Mirror-info"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-sm text-muted",
								children: "транслятор и читалка"
							})] })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("nav", {
							className: "flex max-w-full gap-1 overflow-x-auto",
							"aria-label": "Разделы",
							children: LINKS.map((link) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
								to: link.to,
								className: "nav-link",
								"data-active": pathname === link.to,
								children: link.label
							}, link.to))
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "ml-auto flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SignedOut, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
								to: "/login",
								className: "btn btn-ghost",
								children: "Войти"
							}) }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SignedIn, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(UserButton, {}) })]
						})
					]
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("main", {
				className: "flex-1 py-8",
				children
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("footer", {
				className: "border-t border-line py-6 text-sm text-muted",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "shell flex flex-wrap items-end justify-between gap-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "© Lina Winter · Mirror-info · 2026" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "mt-1 flex flex-wrap gap-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
								href: "https://mirror-info.forum2x2.ru/",
								target: "_blank",
								rel: "noreferrer",
								children: "Сайт"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
								href: "https://mirror-info.forum2x2.ru/publi",
								target: "_blank",
								rel: "noreferrer",
								children: "Публикации"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
								href: "https://pin.it/4e2vPMAMm",
								target: "_blank",
								rel: "noreferrer",
								children: "Pinterest"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
								href: "https://github.com/Lina1209/Mirror-info-",
								target: "_blank",
								rel: "noreferrer",
								children: "GitHub"
							})
						]
					})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "max-w-sm",
						children: "Файлы до 5 МБ. Открытый перевод показывает начало, весь текст видит только владелец."
					})]
				})
			})
		]
	});
}
//#endregion
export { saveStudioTariff as a, useCurrentUserState as c, ownerDesk as i, useMirror as l, Mark as n, updateIntakeStatus as o, Shell as r, updateRegion as s, ClientOnly as t };
