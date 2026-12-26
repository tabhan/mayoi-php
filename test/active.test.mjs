// The setting "active": off in a folder's .mayoi/settings.json idles the server and the commands.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chosen } from "../plugin/active.mjs";
import { fixtureRepo, runResolver } from "./helpers.mjs";
import { canRun, load, mayoi } from "./mayoi.mjs";

const choose = (root, active) => {
  mkdirSync(join(root, ".mayoi"), { recursive: true });
  writeFileSync(join(root, ".mayoi/settings.json"), JSON.stringify({ plugins: { "tabhan-php": { active } } }));
};

test("the folder's file goes before the person's setting; anything else is automatic", () => {
  const file = (active) => JSON.stringify({ plugins: { p: { active } } });
  assert.equal(chosen("", undefined, "p"), "automatic");
  assert.equal(chosen("", "off", "p"), "off");
  assert.equal(chosen(file("on"), "off", "p"), "on");
  assert.equal(chosen(file("automatic"), "off", "p"), "automatic");
  assert.equal(chosen("not json", "on", "p"), "on");
});

test("off: the server idles and writes nothing; back to automatic without a new install", () => {
  const root = fixtureRepo();
  choose(root, "off");
  const off = runResolver(root);
  assert.equal(off.args[0], "-e");
  assert.equal(off.initializationOptions, undefined);
  assert.ok(!existsSync(join(root, ".mayoi/tabhan-php")));
  assert.equal(runResolver(root, { active: "off" }).args[0], "-e");
  choose(root, "automatic");
  assert.ok(runResolver(root).initializationOptions.storagePath);
});

const plugin = canRun ? await load(new URL("../plugin/main.ts", import.meta.url).href) : null;

test("off: the commands say why and nothing is noted", { skip: canRun ? false : "this node cannot run .ts files" }, async () => {
  const root = fixtureRepo();
  choose(root, "off");
  mayoi.reset(root);
  await mayoi.emit("editor.open", { path: root + "/src/Lib/Greeter.php", language: "php" });
  await plugin.openFile();
  assert.equal(mayoi.picks.length, 0);
  assert.equal(mayoi.storageWrites, 0);
  assert.match(mayoi.notes.join(), /plugins\.tabhan-php\.active/);
});

test("Open File's key: handed to the plugin the folder is for, taken only by one it is for, never handed on", { skip: canRun ? false : "this node cannot run .ts files" }, async () => {
  const { commands } = await import("./mayoi.mjs");
  const got = [];
  const other = commands.register("tabhan-other.openFile", (arg) => { got.push(arg); return true; });
  try {
    const root = fixtureRepo();
    choose(root, "off");
    mayoi.reset(root);
    await mayoi.run("tabhan-php.openFile");
    assert.deepEqual(got, ["handoff"]);
    assert.equal(mayoi.picks.length + mayoi.notes.length, 0);
    assert.equal(await mayoi.run("tabhan-php.openFile", "handoff"), false);
    assert.deepEqual(got, ["handoff"]);
    choose(root, "automatic");
    mayoi.answers.push(() => undefined);
    assert.equal(await mayoi.run("tabhan-php.openFile", "handoff"), true);
    assert.equal(mayoi.picks.length, 1);
  } finally { other.dispose(); }
  const root = fixtureRepo();
  choose(root, "off");
  mayoi.reset(root);
  await mayoi.run("tabhan-php.openFile");
  assert.match(mayoi.notes.join(), /is off in this folder/);
});
