import { I as setIntakeStatus, O as normalize, S as getSql, T as lockOrders, w as listIntake, z as writeTariff } from "./studio.server-BryFCrWZ.mjs";
import { i as TSS_SERVER_FUNCTION, r as createServerFn } from "./ssr.mjs";
import { t as authMiddleware } from "./middleware-BWPM3TUB.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/server-CLVAAQow.js
var createServerRpc = (serverFnMeta, splitImportFn) => {
	const url = "/_serverFn/" + serverFnMeta.id;
	return Object.assign(splitImportFn, {
		url,
		serverFnMeta,
		[TSS_SERVER_FUNCTION]: true
	});
};
var pullState_createServerFn_handler = createServerRpc({
	id: "f819b1159a50786fdd40f40972a113ba9ab222e9d4cab07993db3d0f1ec232fb",
	name: "pullState",
	filename: "src/lib/mirror/server.ts"
}, (opts) => pullState.__executeServer(opts));
var pullState = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(pullState_createServerFn_handler, async ({ context }) => {
	const row = (await (await getSql())`
      select payload, updated_at from mirror_state where user_id = ${context.userId}
    `)[0];
	if (!row) return null;
	return {
		payload: row.payload,
		updatedAt: Number(row.updated_at)
	};
});
var pushState_createServerFn_handler = createServerRpc({
	id: "76d6d635539ac8b00d827def4a3d671fb7b6db7a834b8110e3c72a8ff7254e1c",
	name: "pushState",
	filename: "src/lib/mirror/server.ts"
}, (opts) => pushState.__executeServer(opts));
var pushState = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => {
	if (!input || typeof input.payload !== "string" || typeof input.updatedAt !== "number") throw new Error("Некорректный кабинет");
	if (input.payload.length > 16e5) throw new Error("Кабинет слишком большой для сохранения");
	return input;
}).handler(pushState_createServerFn_handler, async ({ context, data }) => {
	let locked;
	try {
		locked = lockOrders(normalize(JSON.parse(data.payload)));
	} catch {
		throw new Error("Кабинет не читается");
	}
	const payload = JSON.stringify(locked);
	await (await getSql())`
      insert into mirror_state (user_id, payload, updated_at)
      values (${context.userId}, ${payload}, ${data.updatedAt})
      on conflict (user_id) do update
      set payload = excluded.payload, updated_at = excluded.updated_at
    `;
	return {
		payload,
		updatedAt: data.updatedAt
	};
});
var ownerDesk_createServerFn_handler = createServerRpc({
	id: "95cd1b7d918e9a80b4408e8dfcb7b525dc0296062702e953c7de062ecaecd63f",
	name: "ownerDesk",
	filename: "src/lib/mirror/server.ts"
}, (opts) => ownerDesk.__executeServer(opts));
var ownerDesk = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(ownerDesk_createServerFn_handler, async ({ context }) => listIntake(context.userId));
var saveStudioTariff_createServerFn_handler = createServerRpc({
	id: "8c8fcc7f55ad00380f4622baaddb56b306936b42e5cfa95d0c6a1ec73c009a81",
	name: "saveStudioTariff",
	filename: "src/lib/mirror/server.ts"
}, (opts) => saveStudioTariff.__executeServer(opts));
var saveStudioTariff = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((tariff) => {
	if (!tariff || !Array.isArray(tariff.regions)) throw new Error("Некорректный тариф");
	return tariff;
}).handler(saveStudioTariff_createServerFn_handler, async ({ context, data }) => writeTariff(context.userId, data));
var updateIntakeStatus_createServerFn_handler = createServerRpc({
	id: "0e1e24ec05f0d7cd4fd4182ba23114a545f9ad599df8614e4574e9825dca1e10",
	name: "updateIntakeStatus",
	filename: "src/lib/mirror/server.ts"
}, (opts) => updateIntakeStatus.__executeServer(opts));
var updateIntakeStatus = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => {
	if (!input?.id || !input.status) throw new Error("Некорректная заявка");
	return input;
}).handler(updateIntakeStatus_createServerFn_handler, async ({ context, data }) => setIntakeStatus(context.userId, data.id, data.status));
//#endregion
export { ownerDesk_createServerFn_handler, pullState_createServerFn_handler, pushState_createServerFn_handler, saveStudioTariff_createServerFn_handler, updateIntakeStatus_createServerFn_handler };
