import type * as T from "../api/types";
import { setClockOffset } from "../clock";
import { addDays, dayIn, dayOfWeek, instantAt } from "../dates";

/** What the mock backend remembers. Kept in the browser, so changes survive a reload until the demo is reset. */

export type PersonRow = Omit<T.Person, "managerName">;
export type ProjectRow = {
  id: string;
  name: string;
  description: string | null;
  status: T.ProjectStatus;
  managerId: string;
  memberIds: string[];
  version: number;
};
export type TaskRow = {
  id: string;
  name: string;
  details: string | null;
  projectId: string;
  assigneeId: string;
  creatorId: string;
  status: T.TaskStatus;
  dueDate: T.LocalDate;
  lastUpdateDate: T.LocalDate | null;
  version: number;
};
export type EntryRow = {
  id: string;
  kind: "UPDATE" | "COMMENT";
  taskId: string;
  personId: string;
  status: T.UpdateStatus | null;
  text: string | null;
  fileIds: string[];
  workDate: T.LocalDate;
  at: T.Instant;
};
export type FileRow = {
  id: string;
  name: string;
  contentType: string;
  sizeBytes: number;
  stage: "WAITING" | "SCANNING" | "READY" | "REJECTED" | "DELETED";
  scannedAt: T.Instant | null;
  attached: boolean;
};
export type NotificationRow = T.Notification & { personId: string };
export type SharingRow = {
  consent: T.ConsentChoice;
  consentTextVersion: string;
  on: boolean;
  changedAt: T.Instant;
  lastSentAt: T.Instant | null;
  area: string | null;
  lat: number | null;
  lng: number | null;
};
export type MicrosoftRow = {
  available: boolean;
  connectedById: string | null;
  connectedAt: T.Instant | null;
  problem: T.MicrosoftStatus["problem"];
  attempt: { state: string; expiresAt: T.Instant } | null;
};

export type Db = {
  schema: number;
  clockOffset: number;
  signedInAs: string | null;
  /** Switches in the preview panel, to see how screens behave when things go wrong. */
  preview: { slow: boolean; failLoading: boolean; failNext: boolean; staleNext: boolean };
  organisation: T.Organisation;
  people: PersonRow[];
  projects: ProjectRow[];
  tasks: TaskRow[];
  entries: EntryRow[];
  files: FileRow[];
  notifications: NotificationRow[];
  preferences: Record<string, T.NotificationPreferences>;
  sharing: Record<string, SharingRow>;
  sessions: (T.Session & { personId: string })[];
  onLeave: { personId: string; date: T.LocalDate }[];
  holidays: T.Holiday[];
  microsoft: MicrosoftRow;
  challenge: { id: string; phone: string; wrong: number } | null;
  remindedAt: Record<string, T.Instant>;
};

const SCHEMA = 2;
const KEY = "daily-updates-demo";
const ZONE = "Asia/Kolkata";

let current: Db | null = null;

export function db(): Db {
  if (!current) {
    current = read() ?? seed();
    setClockOffset(current.clockOffset);
  }
  return current;
}

export function save() {
  localStorage.setItem(KEY, JSON.stringify(db()));
}

/** Starts the demo again, as the same person. */
export function reset() {
  const signedInAs = db().signedInAs;
  current = seed();
  current.signedInAs = current.people.some((person) => person.id === signedInAs) ? signedInAs : null;
  setClockOffset(current.clockOffset);
  save();
}

function read(): Db | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Db | null;
    if (saved?.schema !== SCHEMA) return null;
    // "Today" was fixed when the demo was seeded. Start again once that day has passed.
    const seededFor = dayIn(ZONE, new Date(Date.now() + saved.clockOffset));
    return seededFor === demoDay(holidaysAround()) ? saved : { ...seed(), signedInAs: saved.signedInAs };
  } catch {
    return null;
  }
}

function holidaysAround(): T.Holiday[] {
  const year = new Date().getFullYear();
  return [year - 1, year, year + 1].flatMap((y) => [
    { date: `${y}-01-26`, name: "Republic Day" },
    { date: `${y}-05-01`, name: "Maharashtra Day" },
    { date: `${y}-08-15`, name: "Independence Day" },
    { date: `${y}-10-02`, name: "Gandhi Jayanti" },
    { date: `${y}-12-25`, name: "Christmas Day" },
  ]);
}

function isWorkday(day: T.LocalDate, holidays: T.Holiday[]) {
  return !["SATURDAY", "SUNDAY"].includes(dayOfWeek(day)) && !holidays.some((holiday) => holiday.date === day);
}

function previousWorkday(day: T.LocalDate, holidays: T.Holiday[]): T.LocalDate {
  let date = addDays(day, -1);
  while (!isWorkday(date, holidays)) date = addDays(date, -1);
  return date;
}

/** Today, or the last working day before it, so the screens always show a busy afternoon. */
function demoDay(holidays: T.Holiday[]): T.LocalDate {
  const today = dayIn(ZONE, new Date());
  return isWorkday(today, holidays) ? today : previousWorkday(today, holidays);
}

function seed(): Db {
  const holidays = holidaysAround();
  const today = demoDay(holidays);
  const startsAt = instantAt(today, "14:40", ZONE);
  const at = (day: T.LocalDate, time: string) => instantAt(day, time, ZONE).toISOString();
  const minutesAgo = (minutes: number) => new Date(startsAt.getTime() - minutes * 60_000).toISOString();
  const workdays: T.LocalDate[] = [];
  for (let day = today; workdays.length < 11; ) workdays.push((day = previousWorkday(day, holidays)));
  const yesterday = workdays[0];

  const person = (
    id: string, name: string, role: T.Role, managerId: string | null, last: string, status: T.PersonStatus = "ACTIVE", email = true,
  ): PersonRow => ({
    id, name, role, managerId, status, version: 1,
    phone: `+9155501${last}`,
    workEmail: email ? `${name.toLowerCase().replace(" ", ".")}@punefield.example` : null,
  });
  const people = [
    person("sameer", "Sameer Khanna", "ADMIN", null, "00101"),
    person("meera", "Meera Joshi", "MANAGER", "sameer", "04102"),
    person("arjun", "Arjun Rao", "MANAGER", "sameer", "04190"),
    person("rohan", "Rohan Deshmukh", "EMPLOYEE", "meera", "04821"),
    person("neha", "Neha Kulkarni", "EMPLOYEE", "meera", "04822"),
    person("farhan", "Farhan Shaikh", "EMPLOYEE", "meera", "04823"),
    person("vikram", "Vikram Patil", "EMPLOYEE", "meera", "04824"),
    person("priya", "Priya Menon", "EMPLOYEE", "meera", "04825"),
    person("ananya", "Ananya Iyer", "EMPLOYEE", "meera", "04826"),
    person("kavya", "Kavya Nair", "EMPLOYEE", "meera", "07736", "INVITED", false),
    person("dev", "Dev Malhotra", "EMPLOYEE", "arjun", "04831"),
    person("sana", "Sana Qureshi", "EMPLOYEE", "arjun", "04832", "ACTIVE", false),
  ];

  const project = (id: string, name: string, managerId: string, memberIds: string[], description: string,
                   status: T.ProjectStatus = "ACTIVE"): ProjectRow => ({ id, name, managerId, memberIds, description, status, version: 1 });
  const projects = [
    project("warehouse-move", "Warehouse move", "meera", ["rohan", "neha", "farhan", "vikram", "ananya"],
      "Move all stock from the Hadapsar warehouse to Hinjewadi. Dock 3 opens first."),
    project("store-rollout", "Store rollout", "meera", ["rohan", "neha", "priya"],
      "Open the Baner and Kharadi stores with the new shelves, price boards and tills."),
    project("client-onboarding", "Client onboarding", "meera", ["farhan", "vikram", "priya"],
      "Set up the first three clients in the new delivery schedule."),
    project("office-network", "Office network", "meera", ["farhan", "vikram"], "Replace the cables and routers on both floors."),
    project("cold-storage-check", "Cold storage check", "arjun", ["dev", "sana"], "Check every cold room before the summer season."),
    project("annual-stock-audit", "Annual stock audit", "meera", ["neha", "ananya"], "Finished. Kept for reference.", "ARCHIVED"),
  ];

  const task = (id: string, projectId: string, name: string, assigneeId: string, status: T.TaskStatus, due: number,
                details: string | null = null, creatorId = projectId === "cold-storage-check" ? "arjun" : "meera"): TaskRow => ({
    id, projectId, name, assigneeId, creatorId, status, details, dueDate: addDays(today, due), lastUpdateDate: null, version: 1,
  });
  const tasks = [
    task("test-scanners", "warehouse-move", "Test barcode scanners at dock 3", "rohan", "ON_TRACK", 1,
      "Scan 20 boxes with each scanner. Write down the serial number of any that miss a code."),
    task("label-racks", "warehouse-move", "Label racks A to F", "rohan", "PENDING", 2, "Use the yellow labels. Two per rack, front and side."),
    task("store-checklist", "store-rollout", "Collect signed store checklist", "rohan", "COMPLETED", 0, "The store manager signs page 2."),
    task("price-boards", "store-rollout", "Put up price boards in Baner", "rohan", "ON_TRACK", -1),
    task("stock-count", "warehouse-move", "Update stock count sheet", "neha", "ON_TRACK", 0, "Count what is left in Hadapsar after today's truck."),
    task("shelf-order", "store-rollout", "Check the shelf order for Kharadi", "neha", "COMPLETED", 0),
    task("dock-network", "warehouse-move", "Install network at dock office", "farhan", "BLOCKED", 1,
      "Two wall sockets and one router. The scanners need this to work.", "rohan"),
    task("client-visit", "client-onboarding", "Visit the Hinjewadi client site", "farhan", "ON_TRACK", 4),
    task("floor-plan", "office-network", "Mark router positions on the floor plan", "farhan", "PENDING", 6),
    task("return-scanners", "warehouse-move", "Return faulty scanners to vendor", "vikram", "ON_TRACK", 0),
    task("cable-count", "office-network", "Count the cables for floor 2", "vikram", "PENDING", 3),
    task("driver-list", "client-onboarding", "Send the driver list to the client", "vikram", "ON_TRACK", 2),
    task("till-training", "store-rollout", "Train the Kharadi team on the tills", "priya", "PENDING", 5),
    task("client-contacts", "client-onboarding", "Collect client contact details", "priya", "ON_TRACK", 1),
    task("move-pallets", "warehouse-move", "Move pallets out of bay 2", "ananya", "ON_TRACK", 1),
    task("safety-signs", "warehouse-move", "Put up safety signs at the ramp", "ananya", "COMPLETED", 0),
    task("room-temperatures", "cold-storage-check", "Record temperatures in rooms 1 to 4", "dev", "ON_TRACK", 2),
    task("door-seals", "cold-storage-check", "Check the door seals", "sana", "BLOCKED", 3),
    task("fire-exits", "warehouse-move", "Photograph the fire exits", "neha", "CANCELLED", 2),
  ];

  const files: FileRow[] = [
    { id: "file-wiring", name: "dock-office-wiring.jpg", contentType: "image/jpeg", sizeBytes: 2_340_112, stage: "READY", scannedAt: null, attached: true },
    { id: "file-checklist", name: "baner-checklist-signed.pdf", contentType: "application/pdf", sizeBytes: 418_220, stage: "READY", scannedAt: null, attached: true },
    { id: "file-pallets", name: "bay-2.jpg", contentType: "image/jpeg", sizeBytes: 1_804_551, stage: "READY", scannedAt: null, attached: true },
  ];

  const entries: EntryRow[] = [];
  let count = 0;
  const entry = (kind: "UPDATE" | "COMMENT", taskId: string, personId: string, when: T.Instant, text: string | null,
                 status: T.UpdateStatus | null = null, fileIds: string[] = []) => {
    const workDate = dayIn(ZONE, when);
    entries.push({ id: `entry-${++count}`, kind, taskId, personId, status, text, fileIds, workDate, at: when });
    const row = tasks.find((one) => one.id === taskId)!;
    if (kind === "UPDATE" && (!row.lastUpdateDate || row.lastUpdateDate < workDate)) row.lastUpdateDate = workDate;
  };

  // Earlier days, so the calendar and the feed have something to show
  const history: Record<string, [string, string[]][]> = {
    rohan: [
      ["price-boards", ["Four boards are up. Six left for tomorrow.", "The printer is sending two boards again.", "Measured the walls and marked the holes."]],
      ["test-scanners", ["Tested eight scanners. One misses long codes.", "Charged all the scanners and updated them.", "Asked the vendor for the user guide."]],
    ],
    neha: [
      ["stock-count", ["Bays 1 and 2 are counted.", "Found 14 boxes without labels. Listed them on page 3.", "Started with the small items."]],
      ["shelf-order", ["Two shelf sizes were missing. Asked the vendor.", "Compared the order with the store plan."]],
    ],
    farhan: [
      ["client-visit", ["Visit confirmed for next week.", "Called the client. They want to move the date."]],
      ["dock-network", ["Cables are here. Waiting for the wall sockets.", "Ordered the router and the wall sockets."]],
    ],
    vikram: [
      ["return-scanners", ["Packed five scanners. The courier comes tomorrow.", "The vendor accepted the return."]],
      ["driver-list", ["Nine of twelve drivers have confirmed.", "Called the first five drivers."]],
    ],
    priya: [["client-contacts", ["Two clients replied. One is still missing.", "Sent the contact form to all three clients."]]],
    ananya: [["move-pallets", ["Moved 22 pallets. The forklift was free until 3 pm.", "Moved 18 pallets to the new racks."]]],
    dev: [["room-temperatures", ["Rooms 1 and 2 are fine.", "Placed the thermometers."]]],
  };
  [...workdays].reverse().forEach((day, index) => {
    const age = workdays.length - 1 - index;
    Object.entries(history).forEach(([personId, topics], order) => {
      topics.forEach(([taskId, notes], n) => {
        const note = notes[(age - n) / 2]; // every note once, every second day
        if (note) entry("UPDATE", taskId, personId, at(day, `${11 + n * 3 + (order % 3)}:${10 + order * 6}`), note, "ON_TRACK");
      });
    });
  });
  entry("UPDATE", "door-seals", "sana", at(yesterday, "16:20"), "Room 3 is locked and nobody here has the key.", "BLOCKED");
  entry("COMMENT", "dock-network", "meera", at(yesterday, "17:05"), "Which sockets are missing? I can pick them up in the morning.");
  entry("COMMENT", "dock-network", "farhan", at(yesterday, "17:12"), "Two double sockets, white. Thank you!");

  // Today
  entry("UPDATE", "safety-signs", "ananya", at(today, "10:05"), "All six signs are up.", "COMPLETED");
  entry("UPDATE", "stock-count", "neha", at(today, "10:40"), "Hadapsar is counted up to bay 5. I'll finish after lunch.", "ON_TRACK");
  entry("UPDATE", "room-temperatures", "dev", at(today, "10:55"), "Room 4 is two degrees too warm. I asked for a check.", "ON_TRACK");
  entry("UPDATE", "store-checklist", "rohan", at(today, "11:20"), "Signed by the Baner store manager.", "COMPLETED", ["file-checklist"]);
  entry("UPDATE", "move-pallets", "ananya", at(today, "11:45"), "Half of bay 2 is empty now.", "ON_TRACK", ["file-pallets"]);
  entry("UPDATE", "shelf-order", "neha", at(today, "12:30"), "The order is right. Sent it to the vendor.", "COMPLETED");
  entry("UPDATE", "dock-network", "farhan", at(today, "13:15"),
    "The electrician hasn't finished the wiring. I can't connect the router until the power is on.", "BLOCKED", ["file-wiring"]);
  entry("COMMENT", "dock-network", "rohan", at(today, "13:40"), "The scanners at dock 3 need this network too, so I'm waiting as well.");
  entry("UPDATE", "test-scanners", "rohan", at(today, "14:05"), "12 of 20 scanners tested. All fine so far.", "ON_TRACK");
  entry("COMMENT", "test-scanners", "meera", at(today, "14:20"), "Good. Keep the faulty one aside for Vikram, please.");
  entries.sort((a, b) => a.at.localeCompare(b.at));

  const named = (id: string): T.Named => ({ id, name: people.find((one) => one.id === id)!.name });
  const taskNamed = (id: string) => {
    const row = tasks.find((one) => one.id === id)!;
    const owner = projects.find((one) => one.id === row.projectId)!;
    return { task: { id: row.id, name: row.name }, project: { id: owner.id, name: owner.name } };
  };
  let alerts = 0;
  const alert = (personId: string, topic: T.Topic, actorId: string | null, title: string, body: string, taskId: string | null,
                 createdAt: T.Instant, read = false): NotificationRow => ({
    id: `alert-${++alerts}`, personId, topic, actor: actorId ? named(actorId) : null, title, body, createdAt, read,
    ...(taskId ? taskNamed(taskId) : { task: null, project: null }),
  });
  const blockedNote = "Install network at dock office: The electrician hasn't finished the wiring. I can't connect the router until the power is on.";
  const notifications = [
    alert("rohan", "COMMENTS", "meera", "commented on your task", "Good. Keep the faulty one aside for Vikram, please.", "test-scanners", at(today, "14:20")),
    alert("rohan", "UPDATES", "farhan", "is blocked", blockedNote, "dock-network", at(today, "13:15")),
    alert("rohan", "REMINDERS", null, "Time for today's update", "4 tasks are waiting for an update.", null, at(today, "10:00"), true),
    alert("rohan", "TASKS", "meera", "gave you a task", "Label racks A to F", "label-racks", at(yesterday, "17:30"), true),
    alert("rohan", "TASKS", "meera", "changed a due date", "Put up price boards in Baner is now due soon", "price-boards", at(yesterday, "12:10"), true),
    alert("farhan", "COMMENTS", "rohan", "commented on your task", "The scanners at dock 3 need this network too, so I'm waiting as well.", "dock-network", at(today, "13:40")),
    alert("meera", "UPDATES", "rohan", "posted an update", "Test barcode scanners at dock 3: 12 of 20 scanners tested. All fine so far.", "test-scanners", at(today, "14:05")),
    alert("meera", "COMMENTS", "rohan", "commented on Install network at dock office", "The scanners at dock 3 need this network too, so I'm waiting as well.", "dock-network", at(today, "13:40")),
    alert("meera", "UPDATES", "farhan", "is blocked", blockedNote, "dock-network", at(today, "13:15")),
    alert("meera", "UPDATES", "neha", "finished a task", "Check the shelf order for Kharadi: The order is right. Sent it to the vendor.", "shelf-order", at(today, "12:30"), true),
    alert("meera", "UPDATES", "ananya", "finished a task", "Put up safety signs at the ramp: All six signs are up.", "safety-signs", at(today, "10:05"), true),
    alert("meera", "TASKS", "rohan", "gave Farhan a task", "Install network at dock office", "dock-network", at(yesterday, "10:15"), true),
    alert("sameer", "UPDATES", "sana", "is blocked", "Check the door seals: Room 3 is locked and nobody here has the key.", "door-seals", at(yesterday, "16:20")),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const place = (area: string | null, lat: number | null, lng: number | null, sent: number | null, on = true, changed = at(today, "09:30")): SharingRow => ({
    consent: "ALLOWED", consentTextVersion: "1", on, changedAt: changed, lastSentAt: sent === null ? null : minutesAgo(sent), area, lat, lng,
  });
  const sharing: Db["sharing"] = {
    rohan: place("Shivajinagar", 18.5314, 73.8446, 1),
    farhan: place("Hinjewadi", 18.5912, 73.7389, 3),
    neha: place("Baner", 18.559, 73.7868, 2),
    vikram: place("Kharadi", 18.5515, 73.9476, 6),
    ananya: place("Hadapsar", 18.5089, 73.926, 1),
    priya: place(null, null, null, null, false, at(today, "09:35")),
    dev: place("Kothrud", 18.5074, 73.8077, 4),
    sana: place(null, null, null, null),
    meera: place("Koregaon Park", 18.5362, 73.8958, 5),
  };

  const session = (id: string, personId: string, deviceName: string, createdAt: T.Instant, lastUsedAt: T.Instant) =>
    ({ id, personId, deviceName, createdAt, lastUsedAt, current: false });
  return {
    schema: SCHEMA,
    clockOffset: startsAt.getTime() - Date.now(),
    signedInAs: null,
    preview: { slow: false, failLoading: false, failNext: false, staleNext: false },
    organisation: {
      id: "pune-field-services", name: "Pune Field Services", timeZone: ZONE,
      workingDays: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"],
      workStartsAt: "09:30:00", workEndsAt: "18:30:00", reminderAt: "10:00:00", version: 1,
    },
    people, projects, tasks, entries, files, notifications, sharing, holidays,
    preferences: {},
    sessions: ["rohan", "meera", "sameer"].flatMap((id) => [
      session(`${id}-phone`, id, "Pixel 9", at(workdays[9], "09:12"), minutesAgo(1)),
      session(`${id}-old`, id, "Galaxy A35", at(workdays[10], "18:02"), at(workdays[4], "08:47")),
    ]),
    onLeave: [{ personId: "sana", date: today }],
    microsoft: { available: true, connectedById: null, connectedAt: null, problem: null, attempt: null },
    challenge: null,
    remindedAt: {},
  };
}
