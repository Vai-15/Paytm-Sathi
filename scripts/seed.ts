import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { addDays } from "../src/lib/format";
import type { Customer, Merchant, Peer, Txn } from "../src/types";

let state = 20261129;
function random() {
  let x = state += 0x6D2B79F5;
  x = Math.imul(x ^ x >>> 15, x | 1);
  x ^= x + Math.imul(x ^ x >>> 7, x | 61);
  return ((x ^ x >>> 14) >>> 0) / 4294967296;
}

const indiaDate = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const asOf = process.argv[2] ?? indiaDate;
if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf) || !Number.isFinite(Date.parse(asOf)) || addDays(asOf, 0) !== asOf) {
  throw new Error("Use a valid YYYY-MM-DD seed date");
}
const merchant: Merchant = { id: "sharma-snacks", name: "Sharma Snacks & Chai", area: "Andheri West", city: "Mumbai", openHour: 8, closeHour: 22, asOf };
const customers: Customer[] = Array.from({ length: 700 }, (_, index) => ({
  id: createHash("sha256").update(`saathi-synthetic-${index}`).digest("hex").slice(0, 16),
  label: `${["Ra***h K.", "Ne***a S.", "Vi***y P.", "An***a M."][index % 4]} · ${String(index + 1).padStart(3, "0")}`,
  consent: random() < .86,
}));
const transactions: Txn[] = [];
const hours = Array.from({ length: 14 }, (_, i) => i + 8).flatMap(hour =>
  Array.from({ length: hour >= 14 && hour < 17 ? 1 : [8, 9, 12, 13, 19, 20].includes(hour) ? 4 : 3 }, () => hour));
const evening: Txn[] = [];
function record(day: string, customer: number, amount: number) {
  const hour = hours[Math.floor(random() * hours.length)];
  const minute = Math.floor(random() * 60);
  const channel = random();
  const txn: Txn = {
    id: `TX-${transactions.length + 1}`,
    ts: `${day}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00+05:30`,
    amount,
    payerId: customers[customer].id,
    method: channel < .7 ? "SOUNDBOX_QR" : channel < .95 ? "UPI_QR" : "CARD",
    status: random() < .015 ? "FAILED" : "SUCCESS",
  };
  if (day >= addDays(asOf, -14) && hour === 20) {
    txn.status = "SUCCESS";
    evening.push(txn);
  }
  transactions.push(txn);
}
const ticket = () => Math.max(20, Math.min(450, Math.round(105 * Math.exp(.36 * Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())))));
for (let daysAgo = 90; daysAgo >= 1; daysAgo--) {
  const day = addDays(asOf, -daysAgo);
  const index = 90 - daysAgo;
  const weekday = new Date(day).getUTCDay();
  const weekend = weekday === 0 || weekday === 6;
  for (let customer = 0; customer < 120; customer++) {
    const lastDay = 22 + customer % 24;
    const inactive = customer < 48 && daysAgo < lastDay;
    const finalVisit = customer < 48 && daysAgo === lastDay;
    const cadence = customer < 48 ? 3 : 5;
    if (finalVisit || (!inactive && (index + customer) % cadence === 0)) {
      record(day, customer, Math.max(20, Math.round(ticket() * (daysAgo <= 7 ? .54 : 1))));
    }
  }
  const occasionalCount = Math.max(8, (weekend ? 55 : 38) - transactions.filter(txn => txn.ts.startsWith(day)).length);
  for (let visit = 0; visit < occasionalCount; visit++) {
    record(day, 120 + (index * 31 + visit) % 580, ticket());
  }
}
const spikeSize = Math.round(evening.length * .07);
for (let i = 0; i < spikeSize; i++) evening[Math.floor(i * evening.length / spikeSize)].status = "FAILED";

const quietRevenue = transactions.filter(t => t.status === "SUCCESS" && Number(t.ts.slice(11, 13)) >= 14 && Number(t.ts.slice(11, 13)) < 17).reduce((sum, t) => sum + t.amount, 0) / 90;
const peers: Peer[] = [{ slot: "14–17", peerMedianDailyRevenue: Math.round(quietRevenue * 1.22) }];
mkdirSync("data", { recursive: true });
for (const [name, payload] of Object.entries({ merchant, customers, transactions, peers })) {
  writeFileSync(`data/${name}.json`, JSON.stringify(payload, null, 2) + "\n");
}
console.table({ customers: customers.length, transactions: transactions.length, eveningFailures: spikeSize, ending: addDays(asOf, -1) });
