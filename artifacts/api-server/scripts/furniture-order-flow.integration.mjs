import { createServer } from "node:net";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { resolve } from "node:path";

const apiEntrypoint = resolve(process.cwd(), "dist/index.mjs");
const startupTimeoutMs = 30_000;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function assertFiniteNumbers(value, path = "$") {
  if (typeof value === "number") {
    assert(Number.isFinite(value), `${path} is not finite: ${value}`);
  } else if (Array.isArray(value)) {
    value.forEach((item, index) => assertFiniteNumbers(item, `${path}[${index}]`));
  } else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      assertFiniteNumbers(item, `${path}.${key}`);
    }
  }
}

async function reservePort() {
  const server = createServer();
  await new Promise((resolveListen, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolveListen);
  });
  const address = server.address();
  assert(address && typeof address === "object", "Could not reserve a test port.");
  await new Promise((resolveClose, reject) => {
    server.close((error) => (error ? reject(error) : resolveClose()));
  });
  return address.port;
}

async function jsonResponse(baseUrl, path, init) {
  const response = await fetch(`${baseUrl}${path}`, init);
  const text = await response.text();
  let body;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(`Expected JSON from API; received HTTP ${response.status}.`);
  }
  assertFiniteNumbers(body);
  return { status: response.status, body };
}

function jsonBody(value) {
  return {
    headers: { "content-type": "application/json" },
    body: JSON.stringify(value),
  };
}

const port = await reservePort();
const baseUrl = `http://127.0.0.1:${port}/api`;
const childEnv = {
  ...process.env,
  PORT: String(port),
  NODE_ENV: "test",
  FURNITURE_PUBLIC_DEMO: "true",
};
delete childEnv.DATABASE_URL;
delete childEnv.YANDEX_SMARTCAPTCHA_SERVER_KEY;

const server = spawn(process.execPath, [apiEntrypoint], {
  cwd: process.cwd(),
  env: childEnv,
  stdio: ["ignore", "pipe", "pipe"],
});
let serverOutput = "";
server.stdout.on("data", (chunk) => {
  serverOutput = `${serverOutput}${chunk}`.slice(-8000);
});
server.stderr.on("data", (chunk) => {
  serverOutput = `${serverOutput}${chunk}`.slice(-8000);
});

let testError;
try {
  const deadline = Date.now() + startupTimeoutMs;
  let ready = false;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(`Test API exited during startup.\n${serverOutput}`);
    }
    const health = await jsonResponse(baseUrl, "/healthz").catch(() => null);
    if (health?.status === 200 && health.body?.status === "ok") {
      ready = true;
      break;
    }
    await delay(250);
  }
  assert(ready, `Test API did not become ready within ${startupTimeoutMs} ms.\n${serverOutput}`);

  const runtime = await jsonResponse(baseUrl, "/furniture/runtime");
  assert(runtime.status === 200 && runtime.body.persistent === false,
    "Integration tests must use isolated in-memory storage.");
  const session = await jsonResponse(baseUrl, "/furniture/auth/session");
  assert(session.status === 200 && session.body.publicDemo === true &&
    session.body.authenticated === false && session.body.role === null,
  "Public demo session must be anonymous and roleless.");

  for (const [path, method] of [
    ["/furniture/orders", "GET"],
    ["/furniture/orders/1", "GET"],
    ["/furniture/dashboard", "GET"],
    ["/furniture/analytics", "GET"],
    ["/furniture/audit-log", "GET"],
    ["/furniture/supplier-requests", "POST"],
    ["/furniture/offcuts", "GET"],
    ["/furniture/offcuts", "POST"],
    ["/furniture/purchase-list", "GET"],
    ["/furniture/orders/1/material-status", "GET"],
    ["/furniture/orders/1/parts.csv", "GET"],
    ["/furniture/orders/1/labels", "GET"],
    ["/furniture/orders/1/measurement", "GET"],
    ["/furniture/orders/1/measurement/photos/upload-url", "POST"],
    ["/furniture/orders/1/measurement/photos/00000000-0000-0000-0000-000000000000", "GET"],
    ["/furniture/orders/1/installation-checklist", "GET"],
  ]) {
    const response = await jsonResponse(baseUrl, path, { method });
    assert(response.status === 503,
      `Public demo must deny ${method} ${path}; received ${response.status}.`);
  }

  const editorStatus = await jsonResponse(baseUrl, "/editor/status");
  assert(editorStatus.status === 200 && editorStatus.body.isEditor === false,
    "Public demo unexpectedly enabled editor access.");
  const upload = await jsonResponse(baseUrl, "/storage/uploads/request-url", {
    method: "POST",
    ...jsonBody({ name: "test.jpg", size: 123, contentType: "image/jpeg" }),
  });
  assert(upload.status === 503, "Public demo upload route must remain unavailable.");

  const materialsResponse = await jsonResponse(baseUrl, "/furniture/materials");
  assert(materialsResponse.status === 200 && materialsResponse.body.length === 16,
    "The public material library should remain available.");
  const material = materialsResponse.body.find((row) => row.available);
  assert(material, "No available seeded material for the pricing test.");

  const demoTrack = await jsonResponse(
    baseUrl,
    "/furniture/track?contractNumber=%D0%98%D0%9C-2026-038",
  );
  assert(demoTrack.status === 200, "Synthetic demo tracking should remain available.");
  assert(!("customerName" in demoTrack.body) && !("phone" in demoTrack.body) &&
    !("address" in demoTrack.body),
  "Public tracking must never return customer contact details.");

  const created = await jsonResponse(baseUrl, "/furniture/orders", {
    method: "POST",
    ...jsonBody({
      kind: "custom",
      requestType: "quote",
      customerName: "Интеграционный заказ",
      phone: "+7 999 000-00-00",
      district: "Центральный",
      address: "Тестовый адрес",
      productName: "Тестовая кухня",
      summary: "Автоматическая проверка серверного расчёта.",
      leadSource: "Сайт",
      totalPrice: 1,
      configuration: {
        layout: "straight",
        widthMm: 1800,
        depthMm: 600,
        materialIds: [material.id],
        appliances: [],
        mezzanine: false,
      },
      pricingOptions: { floor: 1, hasElevator: true, assembly: false },
      items: [],
      consent: true,
    }),
  });
  assert(created.status === 201, `Valid quote should be accepted; got ${created.status}.`);
  assert(created.body.totalPrice > 1 && Number.isFinite(created.body.totalPrice),
    "The server must calculate the quote and ignore any client-supplied total.");
  assert(typeof created.body.trackingToken === "string" &&
    created.body.trackingToken.length >= 32,
  "New orders should return a one-time, high-entropy tracking token.");
  assert(created.body.notificationStatus === "disabled",
    "The order must remain saved and clearly report that optional Telegram alerts are disabled.");

  const tracked = await jsonResponse(
    baseUrl,
    `/furniture/track?token=${encodeURIComponent(created.body.trackingToken)}`,
  );
  assert(tracked.status === 200 && tracked.body.orderNumber === created.body.orderNumber,
    "The one-time tracking token should resolve the newly created order.");
  assert(!("customerName" in tracked.body) && !("phone" in tracked.body) &&
    !("address" in tracked.body),
  "Token tracking must only expose customer-safe order status.");

  const invalidDimensions = await jsonResponse(baseUrl, "/furniture/orders", {
    method: "POST",
    ...jsonBody({
      kind: "custom",
      customerName: "Тест",
      phone: "+7 999 111-22-33",
      district: "Центральный",
      productName: "Невозможная кухня",
      summary: "Проверка ограничения размеров.",
      configuration: {
        layout: "straight",
        widthMm: 1,
        depthMm: 1,
        materialIds: [],
        appliances: [],
        mezzanine: false,
      },
      pricingOptions: { floor: 1, hasElevator: true, assembly: false },
      items: [],
      consent: true,
    }),
  });
  assert(invalidDimensions.status === 400,
    "Out-of-range dimensions should fail before an order is saved.");

  console.log("PASS: public demo keeps CRM reads and mutations locked");
  console.log("PASS: demo tracker returns no customer contact fields");
  console.log("PASS: public order pricing is computed by the server");
  console.log("PASS: a one-time token tracks the order without exposing personal data");
  console.log("PASS: invalid dimensions are rejected");
} catch (error) {
  testError = error;
} finally {
  if (server.exitCode === null) {
    server.kill("SIGTERM");
    await Promise.race([
      new Promise((resolveExit) => server.once("exit", resolveExit)),
      delay(3_000).then(() => {
        if (server.exitCode === null) server.kill("SIGKILL");
      }),
    ]);
  }
}

if (testError) {
  console.error(`FAIL: ${testError.message}`);
  if (serverOutput) console.error(serverOutput);
  process.exitCode = 1;
} else {
  console.log("Furniture security and order-flow integration checks passed.");
}
