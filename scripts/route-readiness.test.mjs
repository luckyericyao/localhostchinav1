import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { routePhotography } from "../lib/routePhotography.ts";
import { serviceLevels } from "../lib/serviceScope.ts";

const compiled = ts.transpileModule(readFileSync(new URL("../lib/content.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const exports = {};
vm.runInNewContext(compiled, { exports, require: (name) => { assert.equal(name, "@/lib/routePhotography"); return { routePhotography }; } });

test("each current route has three real-place photographs, attribution, and one four-part example day", () => {
  const names = { shanxi: ["Yungang", "Yingxian", "Jinci"], shaolin: ["Shaolin", "Pagoda Forest", "Songyang"], huizhou: ["Hongcun", "Xidi", "Huangshan"], shanghai: ["Bund", "Wukang", "Yu Garden"] };
  for (const [key, anchors] of Object.entries(names)) {
    const route = exports.chinaRoutePages[key];
    assert.equal(route.gallery.images.length, 3);
    assert.equal(route.sampleDay.length, 4);
    const titles = route.gallery.images.map((item) => item.title).join(" ");
    for (const anchor of anchors) assert.ok(titles.includes(anchor), `${key}: missing ${anchor}`);
    for (const image of route.gallery.images) {
      const bytes = readFileSync(new URL(`../public${image.src}`, import.meta.url));
      assert.equal(bytes[0], 0xff);
      assert.equal(bytes[1], 0xd8);
      assert.ok(bytes.length > 40_000);
      assert.ok(image.credit.author);
      assert.equal(new URL(image.credit.source).hostname, "commons.wikimedia.org");
      assert.ok(image.credit.licenseUrl.startsWith("https://"));
    }
  }
});

test("example days have distinct headings, four ordered stops and realistic planning limits", () => {
  const routes = exports.chinaRoutePages;
  const titles = new Set();
  for (const [slug, route] of Object.entries(routes)) {
    assert.ok(route.sampleDayTitle.trim() && !titles.has(route.sampleDayTitle), slug);
    titles.add(route.sampleDayTitle);
    assert.deepEqual(Array.from(route.sampleDay, (part) => part.title), ["Morning", "Noon", "Afternoon", "Evening"], slug);
    assert.ok(route.sampleDay.every((part) => part.copy.trim()), slug);
  }
  assert.match(routes.shanxi.sampleDayNote, /Jinci.*separate day.*Taiyuan/i);
  assert.match(routes.shaolin.sampleDayNote, /training.*separate permission/i);
  assert.match(routes.huizhou.sampleDayNote, /Huangshan.*separate day.*weather/i);
  assert.match(routes.shanghai.sampleDayNote, /late.*next day/i);
});

test("the same three service levels have explicit presence, preparation, and support boundaries", () => {
  assert.equal(serviceLevels.length, 3);
  for (const level of serviceLevels) {
    for (const key of ["summary", "presence", "preparation", "support"]) assert.ok(level[key].length > 30);
  }
  assert.match(serviceLevels[2].support, /not 24\/7/);
});

test("each route explains a concrete choice and points to a different active chapter", () => {
  const routes = exports.chinaRoutePages;
  const questions = new Set();
  const choices = {
    shanxi: /Datong.*Yingxian.*Taiyuan/,
    shaolin: /Pagoda Forest.*permission/i,
    huizhou: /Hongcun.*Huangshan.*weather/i,
    shanghai: /Bund.*dinner.*arrival/i
  };
  for (const [slug, route] of Object.entries(routes)) {
    const { question, guidance, alternative, reason } = route.fit;
    assert.match(question, /[?]$/);
    assert.ok(!questions.has(question));
    questions.add(question);
    assert.match(guidance, choices[slug]);
    assert.notEqual(alternative, slug);
    assert.ok(Object.hasOwn(routes, alternative));
    assert.ok(reason.trim());
    assert.deepEqual(Array.from(route.snapshot, (item) => item.label).sort(),
      ["Best For", "Comfort", "Entry", "Host Role", "Ideal Length", "Pace", "Physical Demand", "Season"]);
  }
});

test("each host example pairs a local decision with its constraint and an alternative", () => {
  const cases = {
    shanxi: [/Yungang/, /open.*steps/i, /Datong.*Yingxian/],
    shaolin: [/Shaolin/, /training.*permission/i, /Pagoda Forest/],
    huizhou: [/Hongcun/, /permission.*home/i, /Moon Pond/],
    shanghai: [/Shanghai/, /private room.*restaurant/i, /hotel/]
  };
  for (const [slug, [place, constraint, alternative]] of Object.entries(cases)) {
    const support = exports.chinaRoutePages[slug].support;
    assert.ok(support?.title.trim(), slug);
    assert.match(support.example, place, slug);
    assert.match(support.check, constraint, slug);
    assert.match(support.alternative, alternative, slug);
  }
});
