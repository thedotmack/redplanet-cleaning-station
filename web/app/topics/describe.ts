/**
 * Plain-English descriptions for ROS topics — designed so a non-roboticist
 * can scan a card and understand what each thing does.
 *
 * Resolution order:
 *   1. Exact name override (TOPIC_DESCRIPTIONS)
 *   2. Pattern-based rules (actions, lifecycle, params, costmaps, …)
 *   3. Message-type fallback (TYPE_DESCRIPTIONS)
 *   4. Last resort: short type name
 */

export interface Topic {
  name: string;
  type: string;
}

// Human-readable label for an action goal name (best-effort title-casing).
function actionTitle(actionName: string): string {
  return actionName
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

// ─── Specific topic overrides ─────────────────────────────────────────────────
const TOPIC_DESCRIPTIONS: Record<string, string> = {
  // Drive / odometry
  "/cmd_vel": "Tells the wheels how fast to drive and turn",
  "/cmd_vel_nav": "Drive command from the navigation stack",
  "/cmd_vel_teleop": "Drive command from a human (joystick/teleop)",
  "/cmd_vel_smoothed": "Drive command after smoothing for acceleration limits",
  "/odom": "Where the robot thinks it has driven, from wheel encoders",
  "/imu": "Tilt, rotation rate, and acceleration from the inertial sensor",

  // Joint / arm
  "/joint_states": "Live angle of every joint in the robot",
  "/fk_pose": "Where the gripper is right now (computed from joint angles)",
  "/ik_solution": "Joint angles needed to reach a target gripper pose",
  "/ik_solution_fk":
    "Where the IK solution would actually place the gripper (sanity check)",
  "/trajectory_execution_event":
    "Notifications about arm trajectory start / finish / abort",

  // Mapping / localization
  "/map": "The static map the robot is navigating in",
  "/initialpose": "Tell the robot where it is starting (for localization)",
  "/amcl_pose": "Best estimate of where the robot is on the map",
  "/clicked_point": "A point clicked in RViz or a UI",
  "/move_base_simple/goal": "Send a one-off navigation goal (legacy interface)",
  "/global_costmap/costmap": "Obstacle map used for planning the full path",
  "/local_costmap/costmap": "Short-range obstacle map around the robot",
  "/global_costmap/published_footprint": "Robot outline drawn on the global map",
  "/local_costmap/published_footprint": "Robot outline drawn on the local map",
  "/mapfree/global_costmap/published_footprint":
    "Robot outline when navigating without a prebuilt map",
  "/plan": "The path the planner is currently following",
  "/received_global_plan": "The global plan handed to the local controller",
  "/transformed_global_plan": "Global plan converted to the robot's frame",
  "/local_plan": "Short trajectory the controller is about to execute",

  // System
  "/tf": "Where every part of the robot is in space, updated live",
  "/tf_static": "Fixed positions that never change (sensor mounts, etc.)",
  "/clock": "Simulated time (used when running in a simulator)",
  "/rosout": "Log messages from every ROS node",
  "/robot_description": "URDF — the robot's geometry, joints, and meshes",
  "/robot/info": "Robot ID, name, and metadata",
  "/diagnostics": "Health reports from every component (OK / WARN / ERROR)",
  "/diagnostics_agg": "Aggregated health summary",
  "/diagnostics_toplevel_state": "Single overall health state for the robot",

  // Input / teleop
  "/joystick": "Raw joystick input vector",
  "/leader_positions":
    "Positions read from the leader arm during teach-by-demo",
  "/input_manager/active_inputs": "Which input source currently has control",
  "/input_manager/custom": "Custom input events from the UI",
  "/vln/actions":
    "Vision-language navigation: action commands chosen by the model",

  // WebRTC
  "/webrtc/start": "Request to start a WebRTC video stream",
  "/webrtc/offer": "WebRTC SDP offer (signalling)",
  "/webrtc/answer": "WebRTC SDP answer (signalling)",
  "/webrtc/ice_in": "Incoming ICE candidates for WebRTC NAT traversal",
  "/webrtc/ice_out": "Outgoing ICE candidates for WebRTC NAT traversal",
  "/ws_messages": "Raw WebSocket messages received by the bridge",
  "/ws_outgoing": "Raw WebSocket messages sent by the bridge",

  // Head
  "/mars/head/current_position": "Current head position (as a string label)",
  "/mars/head/set_position": "Command the head to move to a numbered position",

  // Brain
  "/brain/available_skills": "List of skills the robot knows how to run",
  "/brain/skill_status": "Status of the currently running skill",
};

// ─── Type-based fallbacks ─────────────────────────────────────────────────────
const TYPE_DESCRIPTIONS: Record<string, string> = {
  "sensor_msgs/msg/Image": "Camera image stream",
  "sensor_msgs/msg/CompressedImage": "Camera image stream (compressed)",
  "sensor_msgs/msg/PointCloud2": "3D point cloud from a depth sensor",
  "sensor_msgs/msg/LaserScan": "Laser (lidar) scan",
  "sensor_msgs/msg/CameraInfo": "Camera calibration parameters",
  "sensor_msgs/msg/JointState": "Joint positions, velocities, and efforts",
  "sensor_msgs/msg/BatteryState": "Battery voltage, current, and charge level",
  "sensor_msgs/msg/Imu": "Tilt, rotation rate, and acceleration",
  "sensor_msgs/msg/Range": "Single distance reading (ultrasonic / IR)",
  "stereo_msgs/msg/DisparityImage":
    "Stereo disparity image used to compute depth",
  "geometry_msgs/msg/Twist": "Velocity command (linear + angular)",
  "geometry_msgs/msg/TwistStamped":
    "Velocity command with a timestamp and frame",
  "geometry_msgs/msg/Vector3": "Three numbers (x, y, z)",
  "geometry_msgs/msg/Pose": "Position + orientation",
  "geometry_msgs/msg/PoseStamped":
    "Position + orientation with a timestamp and frame",
  "geometry_msgs/msg/PoseWithCovarianceStamped":
    "Pose with uncertainty estimate",
  "geometry_msgs/msg/PointStamped": "A single 3D point",
  "geometry_msgs/msg/Polygon": "Outline polygon",
  "geometry_msgs/msg/PolygonStamped":
    "Outline polygon with a timestamp and frame",
  "nav_msgs/msg/Odometry": "Pose + velocity estimate over time",
  "nav_msgs/msg/OccupancyGrid": "2D map of free / occupied / unknown cells",
  "nav_msgs/msg/Path": "Sequence of poses forming a planned path",
  "nav2_msgs/msg/Costmap": "Costmap layer (obstacle cost values)",
  "map_msgs/msg/OccupancyGridUpdate": "Patch update to an occupancy grid",
  "visualization_msgs/msg/Marker": "A debug shape for visualization",
  "visualization_msgs/msg/MarkerArray": "Debug shapes for visualization",
  "tf2_msgs/msg/TFMessage": "Transform updates between frames",
  "diagnostic_msgs/msg/DiagnosticArray": "Diagnostic reports",
  "lifecycle_msgs/msg/TransitionEvent":
    "Lifecycle change (node turning on/off)",
  "bond/msg/Status": "Heartbeat between two nodes (alive / dead)",
  "rosgraph_msgs/msg/Clock": "Simulated time",
  "action_msgs/msg/GoalStatusArray": "Status of all in-flight action goals",
  "std_msgs/msg/String": "Plain text data",
  "std_msgs/msg/Bool": "True / false flag",
  "std_msgs/msg/Empty": "Trigger signal (no payload)",
  "std_msgs/msg/Int32": "Single integer",
  "std_msgs/msg/Int32MultiArray": "Array of integers",
  "std_msgs/msg/Float32": "Single decimal number",
  "std_msgs/msg/Float64": "Single decimal number",
  "std_msgs/msg/Float64MultiArray": "Array of decimal numbers",
  "moveit_msgs/msg/PlanningScene": "Snapshot of the world MoveIt is planning in",
  "moveit_msgs/msg/CollisionObject":
    "An object MoveIt should avoid colliding with",
  "moveit_msgs/msg/AttachedCollisionObject":
    "An object attached to the arm (carried)",
  "moveit_msgs/msg/DisplayTrajectory": "Planned arm trajectory for display",
  "moveit_msgs/msg/MotionPlanRequest": "Request for MoveIt to plan a motion",
  "moveit_msgs/msg/PlannerInterfaceDescription": "Available motion planners",
  "brain_messages/msg/AvailableSkills":
    "List of skills currently available to run",
  "brain_messages/msg/RecorderStatus":
    "Status of the teach-by-demo recorder",
  "brain_messages/msg/ReplayStatus": "Status of the demo replay",
  "innate_cloud_msgs/msg/TrainingJobList":
    "Training jobs known to the cloud service",
};

// ─── Resolver ─────────────────────────────────────────────────────────────────

export function describeTopic(t: Topic): string {
  if (TOPIC_DESCRIPTIONS[t.name]) return TOPIC_DESCRIPTIONS[t.name];

  // Action sub-topics: /<name>/_action/<suffix>
  const actionParts = t.name.split("/_action/");
  if (actionParts.length === 2) {
    const action = actionTitle(actionParts[0].split("/").pop() ?? "");
    const suffix = actionParts[1];
    if (suffix === "feedback")
      return `Progress updates while ${action} is running`;
    if (suffix === "status")
      return `Current state of all ${action} goals (pending / running / done)`;
    if (suffix === "cancel_goal") return `Cancel an in-flight ${action}`;
    if (suffix === "send_goal") return `Start a new ${action}`;
    if (suffix === "get_result") return `Final result once ${action} finishes`;
  }

  // Lifecycle
  if (t.name.endsWith("/transition_event"))
    return "Notifies when this node turns on/off or changes state";
  if (t.name.endsWith("/get_state"))
    return "Read whether this node is currently on or off";
  if (t.name.endsWith("/change_state"))
    return "Turn this node on, off, or move it between states";
  if (t.name.endsWith("/get_available_states"))
    return "List the lifecycle states this node supports";
  if (t.name.endsWith("/get_available_transitions"))
    return "List the lifecycle transitions this node supports";

  // Parameters
  if (t.name.endsWith("/parameter_events"))
    return "Broadcast whenever any node's settings change";
  if (t.name.endsWith("/list_parameters"))
    return "List all settings this node exposes";
  if (t.name.endsWith("/get_parameters")) return "Read this node's settings";
  if (t.name.endsWith("/set_parameters")) return "Update this node's settings";
  if (t.name.endsWith("/set_parameters_atomically"))
    return "Update several settings together (all or nothing)";
  if (t.name.endsWith("/describe_parameters"))
    return "Describe types and constraints of this node's settings";

  // Costmap layers (e.g. /global_costmap/inflation_layer)
  const costmapLayer = t.name.match(/\/(global|local|mapfree)_costmap\//);
  if (costmapLayer) {
    if (t.name.endsWith("/costmap_raw")) return "Raw obstacle cost grid";
    if (t.name.endsWith("/costmap_updates")) return "Incremental costmap patch";
    if (t.name.endsWith("/voxel_marked_cloud"))
      return "3D voxels currently marked as obstacles";
    if (t.name.endsWith("/voxel_unknown_cloud"))
      return "3D voxels with unknown state";
    if (t.name.endsWith("/clearing_endpoints"))
      return "Endpoints where the costmap is being cleared";
  }

  // Bonds (node liveness)
  if (t.type === "bond/msg/Status") return "Heartbeat between two nodes";

  // Image topics by name hint
  if (/\/image_raw$/.test(t.name)) return "Raw camera image";
  if (/\/image_rect/.test(t.name)) return "Rectified (undistorted) camera image";
  if (/\/image_color/.test(t.name)) return "Colorized camera image";
  if (/\/camera_info$/.test(t.name)) return "Camera calibration for this stream";
  if (/\/depth/.test(t.name) && t.type.endsWith("/Image"))
    return "Per-pixel depth image";

  // Type fallback
  if (TYPE_DESCRIPTIONS[t.type]) return TYPE_DESCRIPTIONS[t.type];

  return t.type.split("/").pop() ?? t.type;
}
