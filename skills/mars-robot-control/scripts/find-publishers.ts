/**
 * find-publishers.ts — list every node publishing to a ROS topic.
 *
 * Usage: bun run find-publishers.ts <robot-ip> <topic>
 *   bun run find-publishers.ts 192.168.6.56 /cmd_vel
 *
 * Useful when something is unexpectedly driving the robot or torquing the
 * arm — `/rosapi/publishers` tells you exactly which node to investigate
 * or kill on the Jetson.
 */

const robotIp = process.argv[2];
const topic = process.argv[3];

if (!robotIp || !topic) {
  console.error("Usage: bun run find-publishers.ts <robot-ip> <topic>");
  process.exit(1);
}

const ws = new WebSocket(`ws://${robotIp}:9090`);
await new Promise<void>((resolve, reject) => {
  ws.onopen = () => resolve();
  ws.onerror = () => reject(new Error(`Cannot connect to ${robotIp}:9090`));
});

function sanitize(text: string): string {
  return text
    .replace(/\bNaN\b/g, "null")
    .replace(/-Infinity\b/g, "null")
    .replace(/\bInfinity\b/g, "null");
}

ws.onmessage = (ev) => {
  const text = typeof ev.data === "string" ? ev.data : new TextDecoder().decode(ev.data as ArrayBuffer);
  let msg: Record<string, unknown>;
  try {
    msg = JSON.parse(sanitize(text));
  } catch {
    return;
  }
  if (msg.op === "service_response" && (msg as { id?: string }).id === "pubs") {
    const values = msg.values as { publishers?: string[] } | undefined;
    const publishers = values?.publishers ?? [];
    if (publishers.length === 0) {
      console.log(`No publishers on ${topic}.`);
    } else {
      console.log(`Publishers on ${topic} (${publishers.length}):`);
      const counts = new Map<string, number>();
      for (const p of publishers) counts.set(p, (counts.get(p) ?? 0) + 1);
      for (const [node, count] of counts) {
        console.log(`  ${node}${count > 1 ? `  (×${count})` : ""}`);
      }
    }
    ws.close();
    process.exit(0);
  }
};

ws.send(
  JSON.stringify({
    op: "call_service",
    id: "pubs",
    service: "/rosapi/publishers",
    args: { topic },
  }),
);

setTimeout(() => {
  console.error(`Timed out waiting for /rosapi/publishers response.`);
  process.exit(1);
}, 5000);
