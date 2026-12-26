import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { build, launchModule } from "../scripts/build.mjs";
import { repo } from "./helpers.mjs";

const manifest = JSON.parse(readFileSync(join(repo, "plugin.json"), "utf8"));

test("plugin.json embeds the current src/resolve.js (run node scripts/build.mjs)", () => {
  assert.equal(readFileSync(join(repo, "plugin.json"), "utf8"), build());
});

test("manifest declares the PHP server with resolve and install hint", () => {
  assert.equal(manifest.name, "tabhan-php");
  const [s] = manifest.contributes.languageServers;
  assert.deepEqual(s.languages, ["php"]);
  assert.equal(s.command, undefined, "command and resolve are exclusive");
  assert.equal(s.resolve.command, "sh");
  assert.equal(s.install, "npm install -g intelephense");
  for (const a of s.resolve.args) assert.ok(!a.includes("${"), "Mayoi would substitute ${...}");
});

test("the plugin starts for a PHP file or a Composer project, not with Mayoi", () => {
  assert.deepEqual(manifest.activation, ["onLanguage:php", "workspaceContains:composer.json"]);
});

test("settings have valid types and defaults", () => {
  const types = { string: "string", number: "number", boolean: "boolean", array: "object" };
  for (const [k, v] of Object.entries(manifest.contributes.settings)) {
    assert.ok(types[v.type], k + " type");
    assert.equal(typeof v.default, types[v.type], k + " default");
    assert.ok(v.description, k + " description");
  }
});

test("commands and shortcuts use the plugin's prefix; main exists", () => {
  for (const c of manifest.contributes.commands) assert.ok(c.id.startsWith(manifest.name + "."), c.id);
  const ids = new Set(manifest.contributes.commands.map((c) => c.id));
  for (const k of manifest.contributes.keybindings) assert.ok(ids.has(k.command), k.command);
  assert.deepEqual(manifest.contributes.keybindings.map((k) => k.mac), ["cmd+alt+p"]);
  assert.match(readFileSync(join(repo, "plugin/id.mjs"), "utf8"), new RegExp(`PREFIX = "${manifest.name}"`));
});

test("main.ts exports what plugins built on this one call", () => {
  const src = readFileSync(join(repo, "plugin/main.ts"), "utf8");
  for (const name of ["openFile", "refreshFiles", "requirePrograms", "checkPrograms"]) assert.match(src, new RegExp("export (async )?function " + name + "\\("));
  for (const name of ["openFileCommand", "refreshFilesCommand"]) assert.match(src, new RegExp("export const " + name + " = "));
});

test("plugin/launch.mjs holds the current launcher (run node scripts/build.mjs)", () => {
  assert.equal(readFileSync(join(repo, "plugin/launch.mjs"), "utf8"), launchModule());
});
