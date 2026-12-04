import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import { resolveAgentModelStr } from "../../open-sse/services/hermes/agentProfiles.ts";
const chat = fs.readFileSync(new URL("../../src/sse/handlers/chat.ts", import.meta.url), "utf8");
const helpers = fs.readFileSync(
  new URL("../../src/sse/handlers/chatHelpers.ts", import.meta.url),
  "utf8"
);
test("integration: Hermes profiles preserve direct and upstream auto model routes", () => {
  assert.equal(resolveAgentModelStr("forge", "hermes/default"), "hermes/coding");
  assert.equal(resolveAgentModelStr("sentry", "hermes/default"), "hermes/security");
  assert.equal(resolveAgentModelStr("scribe", "hermes/default"), "hermes/free");
  for (const model of ["auto", "auto/coding:pro", "openai/gpt-5.5:priority"])
    assert.equal(resolveAgentModelStr("forge", model), model);
  assert.ok(
    helpers.indexOf("modelStr = routedModelStr;") < helpers.indexOf("const isReservedModel =")
  );
  assert.ok(helpers.includes("parseModelServiceTier(modelStr)"));
});
test("integration: combo fallback honors ambiguous POST and process pressure markers", () => {
  const globalStart = chat.indexOf("// If combo exhausted all models");
  const globalGate = chat.slice(globalStart, chat.indexOf("const fallbackModel =", globalStart));
  assert.ok(globalGate.includes("!isNoReplayResponse(response)"));
  assert.ok(globalGate.includes("!isMarkedLocalProcessPressureResponse(response)"));
  const localStart = chat.indexOf("// Local emergency fallback:");
  const localGate = chat.slice(localStart, chat.indexOf("const local =", localStart));
  assert.ok(localGate.includes("!isNoReplayResponse(response)"));
  assert.ok(localGate.includes("!isMarkedLocalProcessPressureResponse(response)"));
  assert.ok(localGate.includes("response.status >= 500 || response.status === 429"));
  assert.ok(!localGate.includes("runtimeOptions"));
});
test("integration: local model startup follows policy, agent, probe and budget gates", () => {
  const start = chat.indexOf("// Local emergency tier: selecting");
  for (const gate of [
    "if (modelPolicyRejection) return modelPolicyRejection;",
    "if (agentRefusal) return agentRefusal;",
    "if (probeRefusal) return probeRefusal;",
    "if (budgetRejection) return budgetRejection;",
  ])
    assert.ok(chat.indexOf(gate) >= 0 && chat.indexOf(gate) < start, gate);
});
