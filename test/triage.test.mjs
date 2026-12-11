import test from "node:test";
import assert from "node:assert/strict";
import { handleTriage } from "../server.mjs";

async function post(body, raw = false) {
  const source = raw ? body : JSON.stringify(body);
  const request = { async *[Symbol.asyncIterator]() { yield Buffer.from(source); } };
  let status;
  let output;
  const response = {
    writeHead(code) { status = code; },
    end(value) { output = JSON.parse(value); },
  };
  await handleTriage(request, response);
  return { status, body: output };
}

test("rejects malformed or empty input", async () => {
  for (const body of [{ text: "" }, { text: "  " }, {}, { text: 4 }, null, []]) {
    assert.deepEqual(await post(body), { status: 400, body: { status: "invalid_input" } });
  }
  assert.deepEqual(await post("{", true), { status: 400, body: { status: "invalid_input" } });
  assert.deepEqual(await post({ text: "x".repeat(65_536) }), { status: 400, body: { status: "invalid_input" } });
});

test("returns valid classifications", async () => {
  for (const [text, topic] of [["доставка", "delivery"], ["цена", "pricing"], ["вопрос", "other"]]) {
    assert.deepEqual(await post({ text }), {
      status: 200,
      body: { status: "ready", topic, draft: "Спасибо за обращение. Уточним детали заявки." },
    });
  }
});

test("routes provider failures and malformed output to manual review", async () => {
  for (const marker of ["[timeout]", "[error]", "[bad-json]", "[bad-topic]", "[empty-draft]"]) {
    const started = Date.now();
    assert.deepEqual(await post({ text: marker }), {
      status: 200,
      body: { status: "manual_review", topic: null, draft: null },
    });
    if (marker === "[timeout]") assert.ok(Date.now() - started < 1_000);
  }
});
