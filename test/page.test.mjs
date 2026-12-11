import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const script = html.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1];

test("clears the previous draft after manual review", async () => {
  assert.ok(script, "page script exists");
  const elements = new Map();
  for (const id of ["#status", "#draft", "#topic", "#draftText", "#message"]) {
    elements.set(id, { textContent: "", style: { display: "none" }, value: "Заявка" });
  }
  const button = { disabled: false };
  let submit;
  const form = {
    querySelector() { return button; },
    addEventListener(_type, callback) { submit = callback; },
  };
  const document = { querySelector(selector) { return selector === "form" ? form : elements.get(selector); } };
  const replies = [
    { status: "ready", topic: "delivery", draft: "Старый черновик" },
    { status: "manual_review", topic: null, draft: null },
  ];
  const fetch = async () => ({ json: async () => replies.shift() });
  new Function("document", "fetch", script)(document, fetch);
  await submit({ preventDefault() {} });
  assert.equal(elements.get("#draftText").textContent, "Старый черновик");
  assert.equal(elements.get("#topic").textContent, "Доставка");
  await submit({ preventDefault() {} });
  assert.equal(elements.get("#draftText").textContent, "");
  assert.equal(elements.get("#draft").style.display, "none");
  assert.match(elements.get("#status").textContent, /вручную/);
  assert.equal(button.disabled, false);
});
