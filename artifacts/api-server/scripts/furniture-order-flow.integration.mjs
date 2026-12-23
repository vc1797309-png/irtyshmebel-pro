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
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertFiniteNumbers(item, `${path}[${index}]`));
    return;
  }
  if (value && typeof value === "object") {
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
  assert(address && typeof address === "object", "Could not reserve a local test port.");
  await new Promise((resolveClose, reject) => {
    server.close((error) => (error ? reject(error) : resolveClose()));
  });
  return address.port;
}

async function readJson(response) {
  const text = await response.text();
  let body;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(`Expected JSON from API; received HTTP ${response.status}.`);
  }
  assertFiniteNumbers(body);
  if (!response.ok) {
    throw new Error(`API returned HTTP ${response.status}: ${body?.error ?? text}`);
  }
  return body;
}

async function request(baseUrl, path, init) {
  return readJson(await fetch(`${baseUrl}${path}`, init));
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

let orderId;
let testError;
let cleanupError;
let orderStatus = "new";
let initialMaterial;

try {
  const deadline = Date.now() + startupTimeoutMs;
  let ready = false;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(`Test API exited during startup.\n${serverOutput}`);
    }
    try {
      const health = await request(baseUrl, "/healthz");
      if (health.status === "ok") {
        ready = true;
        break;
      }
    } catch {
      // The isolated server may still be applying its in-memory schema.
    }
    await delay(250);
  }
  assert(ready, `Test API did not become ready within ${startupTimeoutMs} ms.\n${serverOutput}`);

  const runtime = await request(baseUrl, "/furniture/runtime");
  assert(runtime.persistent === false, "Safety check failed: integration test must use an isolated in-memory database.");
  const editorStatus = await request(baseUrl, "/editor/status");
  assert(editorStatus.isEditor === false, "Public demo unexpectedly enabled editor access.");
  const uploadResponse = await fetch(`${baseUrl}/storage/uploads/request-url`, {
    method: "POST",
    ...jsonBody({ name: "test.jpg", size: 123, contentType: "image/jpeg" }),
  });
  assert(
    uploadResponse.status === 503,
    `Public demo upload route must remain unavailable; got HTTP ${uploadResponse.status}.`,
  );

  const seededOrders = await request(baseUrl, "/furniture/orders");
  const expectedSeedNumbers = ["038", "039", "040", "041", "042", "043"];
  for (const suffix of expectedSeedNumbers) {
    assert(
      seededOrders.some((order) => order.orderNumber === `ИМ-2026-${suffix}`),
      `Demo seed order ИМ-2026-${suffix} is missing.`,
    );
  }
  const seededOrdersByNumber = new Map(
    seededOrders.map((order) => [order.orderNumber, order]),
  );
  assert(
    seededOrdersByNumber.get("ИМ-2026-038")?.status === "completed" &&
      seededOrdersByNumber.get("ИМ-2026-038")?.prepaymentAmount === 248_000,
    "Order 038 should be completed and fully paid.",
  );
  assert(
    seededOrdersByNumber.get("ИМ-2026-039")?.status === "completed" &&
      seededOrdersByNumber.get("ИМ-2026-039")?.prepaymentAmount === 195_000,
    "Order 039 should be completed and fully paid.",
  );
  assert(
    seededOrdersByNumber.get("ИМ-2026-040")?.status === "assembly" &&
      seededOrdersByNumber.get("ИМ-2026-040")?.prepaymentAmount === 232_500,
    "Order 040 should be in assembly/control with 50% prepayment.",
  );
  for (const orderNumber of expectedSeedNumbers.slice(0, 3).map((suffix) => `ИМ-2026-${suffix}`)) {
    assert(
      seededOrdersByNumber.get(orderNumber)?.claims?.length === 1 &&
        seededOrdersByNumber.get(orderNumber)?.claims?.[0]?.status === "resolved",
      `${orderNumber} should include one resolved demo claim.`,
    );
  }

  const materialsBefore = await request(baseUrl, "/furniture/materials");
  assert(materialsBefore.length === 16, `Expected sixteen tactile samples, got ${materialsBefore.length}.`);
  const sampleByName = new Map(materialsBefore.map((material) => [material.name, material]));
  for (const [name, texture] of [
    ["ЛДСП Дуб Канзас", "oak"],
    ["МДФ Кашемир матовый", "cashmere"],
    ["Компакт-плита Графит", "graphite"],
    ["Рогожка Тихий лен", "linen"],
    ["ЛДСП Egger Белый базовый W908", "white-basic"],
    ["Пластик AGT Supramat Антрацит", "agt-anthracite"],
    ["Выдвижные ящики Blum Tandembox", "blum-tandembox"],
    ["ЛДСП Дуб Галифакс натуральный", "oak-halifax"],
    ["Шпон натурального дуба под маслом", "oak-veneer"],
    ["Эмаль матовая Шалфей (NCS)", "sage-enamel"],
    ["Витрина: Стекло графит в профиле", "graphite-glass"],
    ["Акриловый камень Белый мрамор", "acrylic-marble"],
    ["Постформинг Бетон Лофт", "concrete-loft"],
    ["Профиль-ручка Gola чёрный матовый", "gola-profile"],
    ["Велюр антивандальный Терракота", "terracotta-velour"],
  ]) {
    assert(sampleByName.get(name)?.texture === texture, `Tactile sample "${name}" has an unexpected texture.`);
  }
  assert(
    materialsBefore.some((material) => material.brand === "Hettich" && material.texture === "metal"),
    "The Hettich sample must use a metal texture.",
  );
  const materialCounts = materialsBefore.reduce((counts, material) => {
    counts[material.category] = (counts[material.category] ?? 0) + 1;
    return counts;
  }, {});
  assert(
    materialCounts.board === 4 &&
      materialCounts.facade === 4 &&
      materialCounts.countertop === 3 &&
      materialCounts.hardware === 3 &&
      materialCounts.textile === 2,
    `The material library category split is incorrect: ${JSON.stringify(materialCounts)}.`,
  );
  initialMaterial = materialsBefore.find((material) => Number(material.freeStock) > 2);
  assert(initialMaterial, "No seeded material has enough free stock for the reservation test.");

  const analyticsBefore = await request(baseUrl, "/furniture/analytics?period=current-month");
  const expectedPayrollRoles = [
    "Дизайнер-замерщик",
    "Распиловщик",
    "Кромщик",
    "Сборщик",
    "Монтажник",
  ];
  for (const role of expectedPayrollRoles) {
    const employee = analyticsBefore.payroll.find((row) => row.role === role);
    assert(
      employee && employee.piecework > 0 && employee.closedOrders > 0,
      `Demo payroll is missing a positive amount and order count for ${role}.`,
    );
  }
  assert(
    analyticsBefore.claimReasons.reduce((sum, row) => sum + row.count, 0) >= 3,
    "Demo claims are missing from analytics.",
  );
  const totalPrice = 250_000;
  const created = await request(baseUrl, "/furniture/orders", {
    method: "POST",
    ...jsonBody({
      kind: "custom",
      customerName: "Интеграционный заказ",
      phone: "+7 999 000-00-00",
      district: "Центральный",
      address: "Тестовый адрес",
      productName: "Тестовая кухня",
      summary: "Автоматическая интеграционная проверка конструктора.",
      leadSource: "Сайт",
      totalPrice,
      configuration: {
        layout: "straight",
        widthMm: 1800,
        depthMm: 600,
        materialIds: [initialMaterial.id],
        appliances: [],
        mezzanine: false,
      },
      items: [],
      consent: true,
    }),
  });
  orderId = created.id;
  assert(Number.isInteger(orderId), "Order creation returned no valid id.");
  assert(created.status === "new", `New order has unexpected status: ${created.status}`);

  const visibleOrders = await request(baseUrl, "/furniture/orders");
  assert(
    visibleOrders.some((order) => order.id === orderId),
    "Created order is not visible in the CRM orders list.",
  );

  const updated = await request(baseUrl, `/furniture/orders/${orderId}`, {
    method: "PATCH",
    ...jsonBody({ status: "workshop" }),
  });
  orderStatus = updated.status;
  assert(orderStatus === "workshop", `CRM status update failed: ${orderStatus}`);

  const materialsAfter = await request(baseUrl, "/furniture/materials");
  const reservedMaterial = materialsAfter.find((material) => material.id === initialMaterial.id);
  assert(reservedMaterial, "Reserved material disappeared from the warehouse list.");
  assert(
    Number(reservedMaterial.reservedStock) > Number(initialMaterial.reservedStock),
    "Workshop transition did not increase the material reservation.",
  );
  assert(
    Number(reservedMaterial.freeStock) < Number(initialMaterial.freeStock),
    "Workshop transition did not reduce free stock.",
  );

  const analyticsAfter = await request(baseUrl, "/furniture/analytics?period=current-month");
  assert(
    analyticsAfter.kpis.revenue >= analyticsBefore.kpis.revenue + totalPrice,
    "Analytics did not include the new order after its CRM status update.",
  );
  assert(
    analyticsAfter.orderCosts.some(
      (row) => row.orderId === orderId && row.materials > 0,
    ),
    "Analytics did not recompute material cost for the new order.",
  );

  console.log("PASS: created order from configurator payload");
  console.log("PASS: order became visible in the CRM");
  console.log("PASS: workshop status reserved material and reduced free stock");
  console.log("PASS: analytics included revenue and recomputed material costs");
  console.log("PASS: six Omsk demo orders, resolved claims, and five payroll roles are seeded");
  console.log("PASS: sixteen tactile materials cover five categories with correct textures");
} catch (error) {
  testError = error;
} finally {
  if (orderId && server.exitCode === null) {
    try {
      await request(baseUrl, `/furniture/orders/${orderId}`, {
        method: "PATCH",
        ...jsonBody({ status: "cancelled", note: "Интеграционный тест завершён." }),
      });
      const materialsAfterCleanup = await request(baseUrl, "/furniture/materials");
      const material = materialsAfterCleanup.find((row) => row.id === initialMaterial?.id);
      if (
        initialMaterial &&
        material &&
        Number(material.freeStock) !== Number(initialMaterial.freeStock)
      ) {
        throw new Error("Cleanup did not restore the test material's free stock.");
      }
      console.log("PASS: test order cancelled and reservation released");
    } catch (error) {
      cleanupError = error;
    }
  }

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

if (testError || cleanupError) {
  if (testError) console.error(`FAIL: ${testError.message}`);
  if (cleanupError) console.error(`FAIL: test cleanup: ${cleanupError.message}`);
  if (serverOutput && testError) console.error(serverOutput);
  process.exitCode = 1;
} else {
  console.log("Integration flow completed using isolated PGlite storage.");
}
