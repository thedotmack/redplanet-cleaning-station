/**
 * drive-narrate.ts — drive forward slowly while narrating LiDAR observations
 * in real time, both to stdout and (via /brain/tts) to the robot's speaker.
 *
 * Usage: bun run drive-narrate.ts <robot-ip> [duration-seconds]
 *
 * Behaviour:
 *   - Subscribes to /scan at ~5 Hz; buckets the 360° ring into 8 sectors and
 *     prints the closest hit per sector once per second.
 *   - Speaks a short "I see …" line via /brain/tts roughly every 4 s.
 *   - Drives /cmd_vel forward at 0.10 m/s; if the front sector closes below
 *     0.5 m, stops and turns toward the more-open side.
 *   - Returns clean zero-Twist at the end.
 *
 * Uses raw WebSocket because /scan can serialize NaN / sparse arrays that
 * break strict JSON.parse — we sanitize first.
 */

const ROBOT_IP = process.argv[2];
const DURATION_SECONDS = Number(process.argv[3] ?? 25);

if (!ROBOT_IP) {
  console.error("Usage: bun run drive-narrate.ts <robot-ip> [duration-seconds]");
  process.exit(1);
}

const LINEAR_FWD = 0.10;
const ANGULAR_TURN = 0.7;
const FRONT_STOP_M = 0.5;
const FRONT_CAUTION_M = 0.9;
const EGO_MASK_M = 0.25;        // rays closer than this are the robot itself
const PUBLISH_HZ = 10;
const NARRATE_EVERY_MS = 1000;
const SPEAK_EVERY_MS = 4000;
const MAX_TURN_MS = 3500;       // give up turning after this and just go

interface LaserScan {
  angle_min: number;
  angle_max: number;
  angle_increment: number;
  range_min: number;
  range_max: number;
  ranges: number[];
}

const SECTORS = [
  { name: "FRONT     ", center: 0,                       halfWidth: Math.PI / 8 },
  { name: "front-left",  center:  Math.PI / 4,            halfWidth: Math.PI / 8 },
  { name: "LEFT      ", center:  Math.PI / 2,            halfWidth: Math.PI / 8 },
  { name: "back-left ",  center:  (3 * Math.PI) / 4,      halfWidth: Math.PI / 8 },
  { name: "BEHIND    ", center:  Math.PI,                halfWidth: Math.PI / 8 },
  { name: "back-right",  center: -(3 * Math.PI) / 4,      halfWidth: Math.PI / 8 },
  { name: "RIGHT     ", center: -Math.PI / 2,            halfWidth: Math.PI / 8 },
  { name: "front-right", center: -Math.PI / 4,            halfWidth: Math.PI / 8 },
];

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

function sanitizeJson(text: string): string {
  // Replace NaN / +-Infinity tokens (rosbridge sometimes emits these literally)
  let s = text.replace(/\bNaN\b/g, "null").replace(/-Infinity\b/g, "null").replace(/\bInfinity\b/g, "null");
  // Sparse arrays: [,,1.5] or [1.2,,1.5] or [1.2,,]
  s = s.replace(/,\s*,/g, ",null,");
  s = s.replace(/,\s*,/g, ",null,"); // repeat for adjacents
  s = s.replace(/\[\s*,/g, "[null,");
  s = s.replace(/,\s*\]/g, ",null]");
  return s;
}

function parseRosbridgeMessage(raw: string): Record<string, unknown> | null {
  try {
    return JSON.parse(raw);
  } catch {
    try {
      return JSON.parse(sanitizeJson(raw));
    } catch (e) {
      return null;
    }
  }
}

function summarizeScan(scan: LaserScan): { sectorMinima: number[]; frontMin: number } {
  const sectorMinima = SECTORS.map(() => Infinity);
  for (let i = 0; i < scan.ranges.length; i++) {
    const r = scan.ranges[i];
    if (r === null || !Number.isFinite(r) || r < scan.range_min || r > scan.range_max) continue;
    if (r < EGO_MASK_M) continue; // ignore robot's own body
    const angle = normalizeAngle(scan.angle_min + i * scan.angle_increment);
    for (let s = 0; s < SECTORS.length; s++) {
      const sector = SECTORS[s];
      const diff = Math.abs(normalizeAngle(angle - sector.center));
      if (diff <= sector.halfWidth && r < sectorMinima[s]) {
        sectorMinima[s] = r;
      }
    }
  }
  return { sectorMinima, frontMin: sectorMinima[0] };
}

function describeDistance(meters: number): string {
  if (!Number.isFinite(meters)) return "clear (>scan range)";
  if (meters < 0.4) return `${meters.toFixed(2)}m ⚠ very close`;
  if (meters < 0.9) return `${meters.toFixed(2)}m close`;
  if (meters < 2.0) return `${meters.toFixed(2)}m near`;
  if (meters < 4.0) return `${meters.toFixed(2)}m mid`;
  return `${meters.toFixed(2)}m far`;
}

async function main() {
  console.log(`[narrate] connecting to ${ROBOT_IP}:9090…`);
  const ws = new WebSocket(`ws://${ROBOT_IP}:9090`);
  await new Promise<void>((resolve, reject) => {
    ws.onopen = () => resolve();
    ws.onerror = () => reject(new Error("ws error"));
  });
  console.log("[narrate] connected.");

  let latestScan: LaserScan | null = null;
  let scansSeen = 0;

  ws.onmessage = (ev) => {
    const text = typeof ev.data === "string" ? ev.data : new TextDecoder().decode(ev.data as ArrayBuffer);
    const msg = parseRosbridgeMessage(text);
    if (!msg) return;
    if (msg.op === "publish" && msg.topic === "/scan") {
      latestScan = msg.msg as unknown as LaserScan;
      scansSeen++;
    }
  };

  ws.send(JSON.stringify({ op: "subscribe", topic: "/scan", throttle_rate: 200, queue_length: 1 }));
  ws.send(JSON.stringify({ op: "advertise", topic: "/cmd_vel", type: "geometry_msgs/msg/Twist" }));
  ws.send(JSON.stringify({ op: "advertise", topic: "/brain/tts", type: "std_msgs/msg/String" }));

  function speak(text: string) {
    ws.send(JSON.stringify({ op: "publish", topic: "/brain/tts", msg: { data: text } }));
  }

  console.log("[narrate] waiting for first /scan…");
  const t0 = Date.now();
  while (latestScan === null && Date.now() - t0 < 5000) {
    await new Promise((r) => setTimeout(r, 50));
  }
  if (!latestScan) {
    console.error("No LiDAR data in 5s. Aborting.");
    ws.close();
    process.exit(1);
  }
  const scan0 = latestScan as LaserScan;
  console.log(
    `[narrate] LiDAR alive — ${scan0.ranges.length} rays, FOV ${((scan0.angle_max - scan0.angle_min) * 180 / Math.PI).toFixed(0)}°`,
  );

  function publishTwist(linear: number, angular: number) {
    ws.send(
      JSON.stringify({
        op: "publish",
        topic: "/cmd_vel",
        msg: {
          linear: { x: linear, y: 0, z: 0 },
          angular: { x: 0, y: 0, z: angular },
        },
      }),
    );
  }

  const start = Date.now();
  let mode: "FORWARD" | "TURN" = "FORWARD";
  let modeUntil = 0;
  let lastNarrate = 0;
  let lastSpeak = 0;
  let lastSpoken = "";
  speak("Beginning my room tour. I will tell you what I see.");

  console.log("\n=== Starting drive — narrating every second ===\n");

  const tickMs = 1000 / PUBLISH_HZ;
  while ((Date.now() - start) / 1000 < DURATION_SECONDS) {
    const tickStart = Date.now();
    const { sectorMinima, frontMin } = summarizeScan(latestScan as LaserScan);

    if (mode === "FORWARD") {
      if (frontMin < FRONT_STOP_M) {
        mode = "TURN";
        modeUntil = Date.now() + 1500;
        const leftClear = (Number.isFinite(sectorMinima[1]) ? sectorMinima[1] : 10) + (Number.isFinite(sectorMinima[2]) ? sectorMinima[2] : 10);
        const rightClear = (Number.isFinite(sectorMinima[6]) ? sectorMinima[6] : 10) + (Number.isFinite(sectorMinima[7]) ? sectorMinima[7] : 10);
        const turnDir = leftClear > rightClear ? +1 : -1;
        publishTwist(0, ANGULAR_TURN * turnDir);
        const turnWord = turnDir > 0 ? "left" : "right";
        console.log(`\n[narrate] obstacle ${frontMin.toFixed(2)}m ahead — turning ${turnWord.toUpperCase()}.\n`);
        speak(`Obstacle ${frontMin.toFixed(1)} meters ahead. Turning ${turnWord}.`);
        lastSpeak = Date.now();
      } else {
        const speed = frontMin < FRONT_CAUTION_M ? LINEAR_FWD * 0.5 : LINEAR_FWD;
        publishTwist(speed, 0);
      }
    } else {
      const turnElapsed = Date.now() - (modeUntil - 1500);
      if (Date.now() > modeUntil && frontMin >= FRONT_STOP_M) {
        mode = "FORWARD";
        publishTwist(LINEAR_FWD, 0);
        console.log(`[narrate] path clear (${frontMin.toFixed(2)}m) — resuming forward.\n`);
      } else if (turnElapsed > MAX_TURN_MS) {
        // Stuck — force a forward escape regardless
        mode = "FORWARD";
        publishTwist(LINEAR_FWD * 0.5, 0);
        console.log(`[narrate] turn timed out — nudging forward to escape.\n`);
        speak("I seem stuck. Nudging forward.");
        lastSpeak = Date.now();
      } else if (Date.now() > modeUntil) {
        modeUntil = Date.now() + 500;
      }
    }

    if (Date.now() - lastNarrate >= NARRATE_EVERY_MS) {
      lastNarrate = Date.now();
      const t = ((Date.now() - start) / 1000).toFixed(1);
      console.log(`── t+${t}s [${mode}] ────────────────────────────────`);
      for (let i = 0; i < SECTORS.length; i++) {
        console.log(`  ${SECTORS[i].name}  ${describeDistance(sectorMinima[i])}`);
      }
      const fr = frontMin;
      const lt = sectorMinima[2];
      const rt = sectorMinima[6];
      const bits: string[] = [];
      if (!Number.isFinite(fr) || fr > 4) bits.push("open space stretches ahead");
      else if (fr > 2) bits.push(`a clear lane about ${fr.toFixed(1)} m forward`);
      else if (fr > 0.9) bits.push(`something ${fr.toFixed(1)} m in front`);
      else bits.push(`an obstacle very close at the front (${fr.toFixed(2)} m)`);
      if (Number.isFinite(lt) && lt < 1.2) bits.push(`a wall on the left at ${lt.toFixed(1)} m`);
      if (Number.isFinite(rt) && rt < 1.2) bits.push(`a wall on the right at ${rt.toFixed(1)} m`);
      console.log(`  → I see: ${bits.join(", ")}.\n`);

      if (Date.now() - lastSpeak >= SPEAK_EVERY_MS) {
        const spoken = `I see ${bits.join(", and ")}.`;
        if (spoken !== lastSpoken) {
          speak(spoken);
          lastSpoken = spoken;
        }
        lastSpeak = Date.now();
      }
    }

    const elapsed = Date.now() - tickStart;
    const remaining = tickMs - elapsed;
    if (remaining > 0) await new Promise((r) => setTimeout(r, remaining));
  }

  console.log("\n[narrate] time up — stopping.");
  for (let i = 0; i < 6; i++) {
    publishTwist(0, 0);
    await new Promise((r) => setTimeout(r, 80));
  }
  console.log(`[narrate] scans received: ${scansSeen}`);
  ws.close();
  process.exit(0);
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
