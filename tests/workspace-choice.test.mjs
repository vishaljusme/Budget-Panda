import test from "node:test";
import assert from "node:assert/strict";
import { workspaceChoice } from "../src/workspace-choice.js";

const route = (query, preference, callback = null) =>
  workspaceChoice(new URLSearchParams(query), callback, () => preference);

test("a first visit offers both workspaces and a return visit resumes the chosen one", () => {
  assert.equal(route("", undefined), "choose");
  for (const mode of ["device", "online"]) assert.equal(route("", mode), mode);
  assert.equal(route("workspace=choose", "device"), "choose");
  assert.equal(route("workspace=device", "online"), "device");
  assert.equal(route("workspace=online", "device"), "online");
  assert.equal(workspaceChoice(new URLSearchParams(), null, () => { throw Error("storage blocked"); }), "choose");
});

test("guest links, explicit cloud setup and authentication callbacks outrank a device preference", () => {
  for (const query of ["area=guest", "area=groups", "setup=1", "code=fixture", "workspace=cloud", "view=groups", "area=guest&workspace=device"]) {
    assert.equal(route(query, "device"), "online");
  }
  assert.equal(route("workspace=device", "device", {code: "fixture"}), "online");
});
