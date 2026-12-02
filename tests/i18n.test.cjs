/* 界面语言跟随 Obsidian：中文（含繁体）显示中文，其他语言显示英文。 */

const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function loadApi({ language } = {}) {
  class Empty {}
  const obsidian = {
    Plugin: Empty, ItemView: Empty, TextFileView: Empty, MarkdownView: Empty, Setting: Empty,
    PluginSettingTab: Empty, Notice: Empty, Modal: Empty, FuzzySuggestModal: Empty, TFile: Empty,
    Menu: Empty, Component: Empty, MarkdownRenderer: {}, addIcon: () => {}, setIcon: () => {}
  };
  if (language) obsidian.getLanguage = () => language;
  const context = {
    require: (mod) => (mod === "obsidian" ? obsidian : require(mod)),
    URL, module: { exports: {} }, console,
    window: { setTimeout, getComputedStyle: () => ({ getPropertyValue: () => "" }) },
    document: { createElement: () => ({ style: {}, setAttribute() {}, appendChild() {}, classList: { add() {}, remove() {} } }), body: {} },
    setTimeout, clearTimeout, structuredClone: (o) => JSON.parse(JSON.stringify(o)),
    crypto: globalThis.crypto, atob: globalThis.atob, Buffer, TextEncoder, TextDecoder
  };
  const source = fs.readFileSync(path.join(__dirname, "../main.js"), "utf8");
  vm.runInNewContext(source + "\nmodule.exports.helpers = { inspectMindSource, verifyLicenseCode, parseMindMarkdown, assembleMindMarkdown };", context);
  return context.module.exports.helpers;
}

test("Obsidian 为英文时，界面文字显示英文", async () => {
  const h = loadApi({ language: "en" });
  const res = await h.verifyLicenseCode("", "crisp-mind", {}, null, { online: false });
  assert.match(res.reason, /Invalid license key format/);
  assert.doesNotMatch(res.reason, /[一-龥]/);
});

test("Obsidian 为简体或繁体中文时，保持中文", async () => {
  for (const language of ["zh", "zh-TW"]) {
    const h = loadApi({ language });
    const res = await h.verifyLicenseCode("", "crisp-mind", {}, null, { online: false });
    assert.match(res.reason, /授权码格式无效/);
  }
});

test("其他语言（如日语）回落到英文，读不到语言时用中文", async () => {
  const ja = loadApi({ language: "ja" });
  assert.match((await ja.verifyLicenseCode("", "crisp-mind", {}, null, { online: false })).reason, /Invalid license key format/);
  const none = loadApi();
  assert.match((await none.verifyLicenseCode("", "crisp-mind", {}, null, { online: false })).reason, /授权码格式无效/);
});

test("英文的损坏提示仍被识别为致命损坏", () => {
  const h = loadApi({ language: "en" });
  const good = h.assembleMindMarkdown(h.parseMindMarkdown("# Root\n- One"));
  const warning = h.inspectMindSource(good.replace('"version":', "BROKEN:"));
  assert.ok(warning, "broken data block must produce a warning");
  assert.match(warning, /corrupt|safe reading limit/i);
});
