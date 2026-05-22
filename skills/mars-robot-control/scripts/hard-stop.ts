/**
 * hard-stop.ts — continuously publish zero-Twist on /cmd_vel at 20 Hz to
 * suppress whatever else is moving the robot. Useful when an autonomous
 * skill, BASIC agent, or stray teleop won't let go.
 *
 * Usage: bun run hard-stop.ts <robot-ip>
 * Stop with Ctrl-C.
 */
const ROBOT_IP = process.argv[2];
if (!ROBOT_IP) {
  console.error("Usage: bun run hard-stop.ts <robot-ip>");
  process.exit(1);
}
const ws = new WebSocket(`ws://${ROBOT_IP}:9090`);
await new Promise<void>((res, rej) => {
  ws.onopen = () => res();
  ws.onerror = () => rej(new Error("ws error"));
});
console.log("[stop] connected, flooding zero Twist @ 20Hz");
ws.send(JSON.stringify({ op: "advertise", topic: "/cmd_vel", type: "geometry_msgs/msg/Twist" }));
const zero = JSON.stringify({
  op: "publish",
  topic: "/cmd_vel",
  msg: { linear: { x: 0, y: 0, z: 0 }, angular: { x: 0, y: 0, z: 0 } },
});
let n = 0;
const interval = setInterval(() => {
  ws.send(zero);
  n++;
  if (n % 20 === 0) console.log(`[stop] sent ${n} zero-twists`);
}, 50);
process.on("SIGINT", () => {
  clearInterval(interval);
  ws.close();
  console.log("\n[stop] done");
  process.exit(0);
});
