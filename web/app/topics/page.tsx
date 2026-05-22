"use client";

import { useMemo, useState } from "react";
import topicsData from "./topics-data.json";
import { describeTopic } from "./describe";

interface Topic {
  name: string;
  type: string;
}
interface Category {
  name: string;
  count: number;
  topics: Topic[];
}
interface TopicsData {
  total: number;
  categories: Category[];
}

const data = topicsData as TopicsData;

// ─── Category presentation ────────────────────────────────────────────────────

interface CategoryMeta {
  icon: string;
  accent: string;
  blurb: string;
}

const CATEGORY_META: Record<string, CategoryMeta> = {
  "Navigation & Planning": {
    icon: "🧭",
    accent: "border-l-blue-500",
    blurb: "Path planning, costmaps, behavior trees",
  },
  "Cameras & Perception": {
    icon: "📷",
    accent: "border-l-purple-500",
    blurb: "RGB / depth cameras, stereo disparity, calibration",
  },
  "Arm & Manipulation": {
    icon: "🦾",
    accent: "border-l-orange-500",
    blurb: "Joint states, MoveIt, trajectories, IK/FK",
  },
  "Brain & Skills": {
    icon: "🧠",
    accent: "border-l-pink-500",
    blurb: "High-level skills, emotions, behavior",
  },
  "Mapping & Localization": {
    icon: "🗺️",
    accent: "border-l-cyan-500",
    blurb: "Maps, AMCL, occupancy grids, pose",
  },
  "Drive & Odometry": {
    icon: "🛞",
    accent: "border-l-green-500",
    blurb: "Wheel commands, odom, IMU",
  },
  "Diagnostics & Health": {
    icon: "❤️‍🩹",
    accent: "border-l-red-500",
    blurb: "Battery, bonds, status, diagnostics",
  },
  "Lifecycle & Parameters": {
    icon: "⚙️",
    accent: "border-l-yellow-500",
    blurb: "Node lifecycle, parameter events",
  },
  "Visualization & Markers": {
    icon: "📊",
    accent: "border-l-fuchsia-500",
    blurb: "RViz markers, footprints, polygons",
  },
  "TF & Clock": {
    icon: "🕒",
    accent: "border-l-amber-500",
    blurb: "Transform tree, ROS clock, rosout",
  },
  "Recorder & Replay": {
    icon: "⏺️",
    accent: "border-l-rose-500",
    blurb: "Teach-by-demo recording and playback",
  },
  "Cloud & Training": {
    icon: "☁️",
    accent: "border-l-sky-500",
    blurb: "Innate cloud sync, training jobs",
  },
  "WebRTC & Bridge": {
    icon: "📡",
    accent: "border-l-teal-500",
    blurb: "Live video signalling, WS bridge",
  },
  "Teleop & Input": {
    icon: "🎮",
    accent: "border-l-emerald-500",
    blurb: "Joystick, input manager, leader pose",
  },
  Head: {
    icon: "🙂",
    accent: "border-l-violet-500",
    blurb: "Head position and display",
  },
  "System & Robot Info": {
    icon: "🤖",
    accent: "border-l-gray-500",
    blurb: "Robot description, URDF, identity",
  },
  Other: {
    icon: "📦",
    accent: "border-l-gray-600",
    blurb: "Uncategorized",
  },
};

// ─── Topic humanization ───────────────────────────────────────────────────────

// Capitalize tokens that are well-known acronyms / brand words instead of title-casing.
const ACRONYMS: Record<string, string> = {
  amcl: "AMCL",
  bt: "BT",
  ble: "BLE",
  bond: "Bond",
  cmd: "Cmd",
  cpu: "CPU",
  dds: "DDS",
  fk: "FK",
  gps: "GPS",
  http: "HTTP",
  id: "ID",
  ik: "IK",
  imu: "IMU",
  ip: "IP",
  js: "JS",
  json: "JSON",
  lidar: "LiDAR",
  mars: "MARS",
  mpc: "MPC",
  nav: "Nav",
  nav2: "Nav2",
  odom: "Odometry",
  pcl: "PCL",
  pid: "PID",
  rgb: "RGB",
  ros: "ROS",
  ros2: "ROS2",
  rrt: "RRT",
  rviz: "RViz",
  sdf: "SDF",
  slam: "SLAM",
  ssl: "SSL",
  stl: "STL",
  tcp: "TCP",
  tf: "TF",
  tts: "TTS",
  ui: "UI",
  url: "URL",
  urdf: "URDF",
  uuid: "UUID",
  vln: "VLN",
  webrtc: "WebRTC",
  ws: "WS",
  xml: "XML",
  xyz: "XYZ",
};

// Multi-word phrase overrides applied before generic splitting.
const PHRASES: Record<string, string> = {
  cmd_vel: "Velocity Command",
  cmd_vel_nav: "Nav Velocity Command",
  cmd_vel_teleop: "Teleop Velocity Command",
  cmd_vel_smoothed: "Smoothed Velocity",
  joint_states: "Joint States",
  initialpose: "Initial Pose",
  clicked_point: "Clicked Point",
  parameter_events: "Parameter Events",
  rosout: "ROS Log",
  robot_description: "Robot Description (URDF)",
  fk_pose: "Forward Kinematics Pose",
  ik_solution: "IK Solution",
  ik_solution_fk: "IK Solution (FK)",
  move_base_simple: "Move Base (Simple)",
};

const ACTION_SUFFIXES: Record<string, string> = {
  feedback: "Feedback",
  status: "Status",
  cancel_goal: "Cancel",
  send_goal: "Goal",
  get_result: "Result",
};

function titleWord(w: string): string {
  if (!w) return w;
  const lower = w.toLowerCase();
  if (ACRONYMS[lower]) return ACRONYMS[lower];
  return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
}

function humanizeSegment(seg: string): string {
  if (PHRASES[seg]) return PHRASES[seg];
  // split camelCase and snake_case
  const withSpaces = seg.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  const words = withSpaces.split(/[_\s]+/).filter(Boolean);
  return words.map(titleWord).join(" ");
}

function humanizeTopic(name: string): string {
  const parts = name.split("/").filter(Boolean);
  if (parts.length === 0) return name;

  // Action sub-topics: /.../_action/<suffix>
  const actionIdx = parts.indexOf("_action");
  if (actionIdx > 0 && actionIdx < parts.length - 1) {
    const suffix = parts[actionIdx + 1];
    const actionName = parts[actionIdx - 1];
    const beforeAction = parts.slice(0, actionIdx - 1);
    const suffixLabel =
      ACTION_SUFFIXES[suffix] ?? humanizeSegment(suffix);
    const prefix = beforeAction.length
      ? beforeAction.map(humanizeSegment).join(" · ") + " · "
      : "";
    return `${prefix}${humanizeSegment(actionName)} · ${suffixLabel}`;
  }

  return parts.map(humanizeSegment).join(" · ");
}

function shortType(type: string): string {
  return type.split("/").pop() ?? type;
}

function topicKind(t: Topic): "action" | "service" | "topic" {
  if (t.name.includes("/_action/")) return "action";
  if (t.type.endsWith("Request") || t.type.endsWith("Response")) return "service";
  return "topic";
}

const KIND_BADGE: Record<ReturnType<typeof topicKind>, string> = {
  action: "bg-orange-500/15 text-orange-300 ring-orange-500/30",
  service: "bg-blue-500/15 text-blue-300 ring-blue-500/30",
  topic: "bg-white/5 text-gray-400 ring-white/10",
};

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function TopicsPage() {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.categories
      .map((cat) => {
        if (activeCategory && cat.name !== activeCategory) return null;
        const topics = q
          ? cat.topics.filter(
              (t) =>
                t.name.toLowerCase().includes(q) ||
                t.type.toLowerCase().includes(q) ||
                humanizeTopic(t.name).toLowerCase().includes(q) ||
                describeTopic(t).toLowerCase().includes(q),
            )
          : cat.topics;
        if (topics.length === 0) return null;
        return { ...cat, topics, count: topics.length };
      })
      .filter((c): c is Category => c !== null);
  }, [query, activeCategory]);

  const visibleTotal = filtered.reduce((s, c) => s + c.count, 0);

  return (
    <main className="dot-grid-bg min-h-screen px-6 py-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Robot Topics
            </h1>
            <p className="mt-1 text-sm text-gray-400">
              {visibleTotal} of {data.total} topics across{" "}
              {data.categories.length} categories
            </p>
          </div>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by name or type…"
            className="w-full max-w-xs rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm placeholder-gray-500 outline-none focus:border-white/30"
          />
        </header>

        <nav className="mb-6 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveCategory(null)}
            className={`rounded-full border px-3 py-1 text-xs transition ${
              activeCategory === null
                ? "border-white/40 bg-white/10 text-white"
                : "border-white/10 bg-white/5 text-gray-400 hover:text-white"
            }`}
          >
            All
          </button>
          {data.categories.map((cat) => {
            const meta = CATEGORY_META[cat.name];
            return (
              <button
                key={cat.name}
                type="button"
                onClick={() =>
                  setActiveCategory(activeCategory === cat.name ? null : cat.name)
                }
                className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition ${
                  activeCategory === cat.name
                    ? "border-white/40 bg-white/10 text-white"
                    : "border-white/10 bg-white/5 text-gray-400 hover:text-white"
                }`}
              >
                <span aria-hidden>{meta?.icon ?? "📦"}</span>
                <span>{cat.name}</span>
                <span className="text-gray-500">{cat.count}</span>
              </button>
            );
          })}
        </nav>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((cat) => {
            const meta = CATEGORY_META[cat.name] ?? CATEGORY_META.Other;
            return (
              <section
                key={cat.name}
                className={`overflow-hidden rounded-lg border border-white/10 border-l-4 bg-gray-900/60 ${meta.accent}`}
              >
                <header className="flex items-start gap-3 px-4 py-3">
                  <span className="text-2xl leading-none" aria-hidden>
                    {meta.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <h2 className="truncate text-sm font-semibold uppercase tracking-wider text-gray-100">
                        {cat.name}
                      </h2>
                      <span className="shrink-0 text-xs tabular-nums text-gray-500">
                        {cat.count}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-gray-500">
                      {meta.blurb}
                    </p>
                  </div>
                </header>
                <ul className="custom-scrollbar max-h-[28rem] overflow-y-auto border-t border-white/5 px-2 py-2">
                  {cat.topics.map((t) => {
                    const human = humanizeTopic(t.name);
                    const description = describeTopic(t);
                    const kind = topicKind(t);
                    return (
                      <li
                        key={t.name}
                        className="group flex flex-col gap-1 rounded px-2 py-2 hover:bg-white/5"
                        title={`${t.name}\n${t.type}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="min-w-0 truncate text-sm font-semibold text-gray-100">
                            {human}
                          </span>
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wider ring-1 ring-inset ${KIND_BADGE[kind]}`}
                          >
                            {kind}
                          </span>
                        </div>
                        <p className="text-xs leading-snug text-gray-300">
                          {description}
                        </p>
                        <code
                          className="truncate font-mono text-[10px] text-gray-500"
                          title={t.type}
                        >
                          {t.name}
                        </code>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>

        {filtered.length === 0 && (
          <p className="mt-12 text-center text-sm text-gray-500">
            No topics match your filter.
          </p>
        )}
      </div>
    </main>
  );
}
