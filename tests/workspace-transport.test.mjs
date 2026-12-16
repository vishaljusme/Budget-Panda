import test from "node:test";
import assert from "node:assert/strict";
import {workspaceTransport} from "../src/workspace-transport.js";

test("secure deployments and loopback development can initialize accounts", () => {
  for (const url of ["https://budget-panda.vercel.app", "https://192.168.1.9:8443", "http://localhost:5173", "http://[::1]:5173", "http://127.0.0.1"]) {
    assert.equal(workspaceTransport(url), "accounts");
  }
});
test("private IPv4 HTTP is limited to local groups and public HTTP cannot initialize the app", () => {
  for (const host of ["192.168.0.1", "172.16.255.2", "172.31.0.1", "10.5.4.3"]) {
    assert.equal(workspaceTransport("http://" + host + "/?area=guest"), "local");
  }
  for (const host of ["172.32.0.1","172.15.1.1","192.169.1.1","example.org","localhost.example.org","203.0.113.9"]) {
    assert.equal(workspaceTransport("http://" + host + "/?area=groups"), "blocked");
  }
});
