// v47: diversion status + destination — parsing (feed text / structured fields), labels, and how each mode shows it.
import { build } from "rolldown"; import fs from "fs"; import assert from "assert"; import path from "path"; import { fileURLToPath, pathToFileURL } from "url";
const here = path.dirname(fileURLToPath(import.meta.url));
async function load(src, name) { const out = path.join(here, `.div-${name}.mjs`);
  await build({ input: path.join(here, "../src/" + src), platform: "node", external: [/^react/], moduleTypes: { ".css": "empty", ".woff2": "empty" }, logLevel: "silent", output: { file: out, format: "esm", codeSplitting: false }, write: true });
  const m = await import(pathToFileURL(out).href); fs.unlinkSync(out); return m; }
const D = await load("divert.ts", "d"), CW = await load("clearway.tsx", "cw"), TB = await load("terminal.tsx", "tb"), DY = await load("days.ts", "dy"), GT = await load("gate.tsx", "gt");

// --- parsing feed text ---
const P = (s, dir = "arr") => D.parseDivText(s, dir);
assert.deepStrictEqual([P("DIVERTED TO LIVERPOOL").city, P("DIVERTED TO LIVERPOOL").iata], ["Liverpool", "LPL"]);
assert.deepStrictEqual([P("Diverting to LPL").tense, P("Diverting to LPL").iata], ["ing", "LPL"]);
assert.deepStrictEqual([P("Diverted - EMA").city, P("Diverted - EMA").iata], ["East Midlands", "EMA"]);
assert.equal(P("Diverted to Manchester (MAN)").iata, "MAN");
assert.equal(P("Diverted to Liverpool at 14:20").city, "Liverpool");
assert.equal(P(null, "arr") === null && P("PRZEKIEROWANY DO KATOWIC").iata, "KTW");
assert.equal(P("DIVERTED TO NOWHEREVILLE").city, "Nowhereville"); assert.equal(P("DIVERTED TO NOWHEREVILLE").iata, undefined);
for (const s of ["Diverted", "Diverting", "Flight diverted", "Diverted due to weather", "Diverted to"]) { const d = P(s); assert.equal(d.kind, "diverted", s); assert.ok(!d.city && !d.iata, s + " must not invent a place"); }
assert.equal(P("Diverting").tense, "ing");
for (const s of ["Landed", "Departed", "Cancelled", "Final call", "Boarding", "", null]) assert.equal(P(s), null, String(s));
assert.equal(P("DEPARTURE FROM KATOWICE", "dep").kind, "alt_departure"); assert.equal(P("DEPARTURE FROM KATOWICE", "arr"), null);

// --- labels ---
const F = (o) => ({ id: "x", number: "FR123", origin: { iata: "MAN", tz: "Europe/London" }, destination: { iata: "DUB", city: "Dublin", tz: "Europe/Dublin" }, dep: { scheduled: new Date(Date.now() + 50 * 6e4).toISOString(), gate: "12" }, arr: {}, status: "scheduled", statusText: "", ...o });
assert.equal(D.divLabel(F({ statusText: "Diverting to Liverpool" }), "dep"), "Diverting to Liverpool (LPL)");
assert.equal(D.divLabel(F({ statusText: "Diverted to Liverpool" }), "arr"), "Diverted to Liverpool (LPL)");
assert.equal(D.divLabel(F({ statusText: "Diverting to Liverpool" }), "dep", true), "Diverting to LPL");
assert.equal(D.divLabel(F({ status: "diverted", statusText: "Diverted" }), "arr"), "Diverted");
assert.equal(D.divLabel(F({ status: "diverted", statusText: "Diverting" }), "arr"), "Diverting");
assert.equal(D.divLabel(F({ divert: { kind: "diverted", city: "Liverpool", iata: "LPL", tense: "ing", text: "Diverting to Liverpool" } }), "arr"), "Diverting to Liverpool (LPL)");
assert.equal(D.divLabel(F({ diverted: { iata: "EMA", city: "East Midlands" } }), "arr"), "Diverted to East Midlands (EMA)");
assert.equal(D.divLabel(F({ statusText: "Departed" }), "dep"), null);
assert.equal(D.divLabel(F({ divert: { kind: "alt_departure", city: "Katowice", iata: "KTW" } }), "dep"), "Departing from Katowice (KTW)");
assert.equal(D.isDiverted(F({ statusText: "Final call" })), false);

// --- terminal board themes (shared status) ---
assert.deepStrictEqual(TB.status(F({ statusText: "Diverting to Liverpool" }), "dep"), { txt: "Diverting to Liverpool (LPL)", k: "div dvx" });
assert.deepStrictEqual(TB.status(F({ status: "diverted", statusText: "Diverted" }), "arr"), { txt: "Diverted", k: "div dvx" });
assert.deepStrictEqual(TB.status(F({ remark: { txt: "Diverted to East Midlands", k: "div dvx" } }), "dep"), { txt: "Diverted to East Midlands (EMA)", k: "div dvx" });
assert.equal(TB.status(F({ remark: { txt: "Check-in", k: "" } }), "dep").txt, "Check-in");
assert.equal(TB.status(F({ statusText: "Cancelled", status: "cancelled" }), "dep").txt, "Cancelled");

// --- Clearway: red box like Final Call ---
const pill = (o, dir = "dep") => CW.pill(F(o), dir);
assert.deepStrictEqual(pill({ statusText: "Diverting to Liverpool" }), { t: "Diverting to Liverpool (LPL)", k: "red" });
assert.deepStrictEqual(pill({ status: "diverted", statusText: "Diverted" }, "arr"), { t: "Diverted", k: "red" });
assert.equal(pill({ statusText: "Final call" }).k, "red");
assert.equal(pill({ statusText: "Boarding" }).k, "green");

// --- Radar dot: red for diverted (radar page only) ---
assert.equal(DY.dotOf(F({ status: "diverted", statusText: "Diverted to Liverpool", dep: { scheduled: new Date().toISOString(), actual: new Date().toISOString() } }), "dep"), "r");
assert.equal(DY.dotOf(F({ statusText: "Diverting" }), "arr"), "r");
assert.equal(DY.dotOf(F({ statusText: "Boarding" }), "dep"), "bd");

// --- gate screens ---
assert.equal(GT.stateOf(F({ statusText: "Diverted to Liverpool" })), "diverted");
assert.equal(GT.stateOf(F({ statusText: "Diverting to Liverpool" })), "diverting");
assert.equal(GT.specFromFlight(F({ statusText: "Diverted to Liverpool" }), "mag").divTo, "Liverpool");
assert.equal(GT.specFromFlight(F({ statusText: "Diverted" }), "mag").divTo, undefined);
assert.equal(GT.divTxt({ st: "diverted", divTo: "Liverpool" }, "Diverted"), "Diverted to Liverpool");
assert.equal(GT.divTxt({ st: "diverted" }, "DIVERTED"), "DIVERTED");

// --- server parser agrees (bare diversion, destination, tense) ---
const { execFileSync } = await import("child_process");
execFileSync(process.execPath, [path.join(here, "../../server/test/divert.test.cjs")]);
const srv = fs.readFileSync(path.join(here, "../../server/server.js"), "utf8");
const a = srv.indexOf("const DIV_CITY"), b = srv.indexOf("const mkFlight");
const S = new Function("AP", "PLACE", srv.slice(a, b) + "; const airportOut = a => a; return { parseDivert, divertFields, markDivert };")({ LPL: { iata: "LPL", city: "Liverpool" } }, {});
assert.equal(S.divertFields(S.parseDivert("arr", "Diverting to Liverpool")).label, "Diverting to Liverpool (LPL)");
assert.equal(S.divertFields(S.parseDivert("arr", "Diverted")).label, "Diverted");
const mg = S.markDivert({ status: "scheduled", statusText: "Diverted to Liverpool" }, "arr");
assert.equal(mg.status, "diverted"); assert.equal(mg.divert.label, "Diverted to Liverpool (LPL)"); assert.equal(mg.diverted.iata, "LPL");
assert.equal(S.markDivert({ status: "scheduled", statusText: "Boarding" }, "dep").divert, undefined);

// radar dots never on Clearway
assert.ok(!/kdot|rd-dot/.test(fs.readFileSync(path.join(here, "../src/clearway.tsx"), "utf8")), "no radar dots on Clearway");
console.log("diversion tests ok");
