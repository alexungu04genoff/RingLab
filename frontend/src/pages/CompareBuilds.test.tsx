import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useLoad } from "../shared/hooks/useLoad";
import type { Build, MachinePart, RaceMap } from "../shared/types";
import { BuildDetails } from "./BuildDetails";
import { buildDiff, CompareBuilds, compareUrl } from "./CompareBuilds";

vi.mock("../shared/hooks/useLoad", () => ({ useLoad: vi.fn() }));
vi.mock("../shared/api/api", async original => ({ ...await original<typeof import("../shared/api/api")>(), api: vi.fn(), json: vi.fn() }));
const auth = vi.hoisted(() => ({ user: null as { id: string } | null }));
vi.mock("../features/auth/auth", () => ({ useAuth: () => auth }));

const part = (type: MachinePart["type"], source: string): MachinePart => ({
  id: `${source}-${type}`, type, sourceMachineId: source, sourceMachineName: source,
  sourceMachineImagePath: `/assets/machines/${source}.png`, racingType: "SPEED",
});
const gadget = (id: string, cost: number) => ({
  id, name: `Gadget ${id}`, description: null, slotCost: cost, imagePath: `/assets/gadgets/${id}.png`,
});
const left: Build = {
  id: "left", title: "Sonic speed line", description: "", author: { id: "a", username: "amy" },
  racer: { id: "sonic", name: "Sonic", racingType: "SPEED", imagePath: "/assets/racers/sonic.png" },
  frontPart: part("FRONT", "blue-star"), rearPart: part("REAR", "blue-star"),
  tirePart: part("TIRE", "blue-star"), gameVersion: { id: "v1", version: "1.4.1", releasedAt: "2026-06-23" },
  mapRecommendations: { mode: "ALL", maps: [] }, remixedFrom: null,
  gadgets: [gadget("ring", 1), gadget("boost", 2)], createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-02T00:00:00Z", score: 5, upvotes: 7, downvotes: 2,
};
const right: Build = {
  ...left, id: "right", title: "Shadow mixed line", author: { id: "b", username: "rouge" },
  racer: { id: "shadow", name: "Shadow", racingType: "POWER", imagePath: "/assets/racers/shadow.png" },
  rearPart: part("REAR", "dark-reaper"), gameVersion: { id: "v2", version: "1.3.1", releasedAt: "2026-03-18" },
  gadgets: [gadget("boost", 2), gadget("ring", 1)], score: 2, upvotes: 4, downvotes: 2,
};

beforeEach(() => {
  auth.user = null;
  vi.clearAllMocks();
  vi.mocked(useLoad).mockImplementation((path: string) => {
    if (!path) return { data: undefined, error: "", loading: false };
    if (path === "/builds/left") return { data: left, error: "", loading: false };
    if (path === "/builds/right") return { data: right, error: "", loading: false };
    if (path.startsWith("/builds?")) return {
      data: { items: [left, right], total: 2, page: 0, size: 8 }, error: "", loading: false,
    };
    if (path.includes("/comments")) return { data: { items: [], total: 0, page: 0, size: 20 }, error: "", loading: false };
    if (path === "/game-versions") return { data: [left.gameVersion, right.gameVersion], error: "", loading: false };
    return { data: undefined, error: "Build not found", loading: false };
  });
});
afterEach(cleanup);

it("compares an accessible private setup while labelling its community activity inactive", () => {
  const fallback = vi.mocked(useLoad).getMockImplementation()!;
  vi.mocked(useLoad).mockImplementation((path, refresh) => path === "/builds/left"
    ? { data: { ...left, visibility: "PRIVATE" }, error: "", loading: false } : fallback(path, refresh));
  route("/compare?left=left&right=right");
  expect(screen.getByRole("article", { name: "Left build: Sonic speed line" })).toBeTruthy();
  expect(screen.getByText("🔒 Private · Community activity is hidden.")).toBeTruthy();
  expect(screen.getByRole("article", { name: "Right build: Shadow mixed line" })).toBeTruthy();
});

function route(entry: string) {
  return render(<MemoryRouter initialEntries={[entry]}><Routes>
    <Route path="/compare" element={<CompareBuilds />} />
    <Route path="/builds/:id" element={<div>Build details destination</div>} />
  </Routes></MemoryRouter>);
}

it("automatically includes gadget stats for both builds without a mode control",async()=>{
  route("/compare?left=left&right=right");
  expect(screen.queryByRole("group",{name:"Statistics mode"})).toBeNull();
  const calls=vi.mocked(useLoad).mock.calls.map(([path])=>path);
  expect(calls.some(path=>path.startsWith("/stats/persisted/left?"))).toBe(true);
  expect(calls.some(path=>path.startsWith("/stats/persisted/right?"))).toBe(true);
  expect(screen.queryByRole("group",{name:"Statistics mode"})).toBeNull();
  expect(screen.getAllByRole("button",{name:"Try a scenario"})).toHaveLength(1);
});

it("renders both URL-selected builds and preserves gadget order and plate usage", () => {
  route("/compare?left=left&right=right");
  expect(screen.getByRole("article", { name: "Left build: Sonic speed line" })).toBeTruthy();
  expect(screen.getByRole("article", { name: "Right build: Shadow mixed line" })).toBeTruthy();
  const leftColumn = screen.getByRole("article", { name: "Left build: Sonic speed line" });
  const gadgets = within(leftColumn).getAllByRole("listitem");
  expect(gadgets[0].textContent).toContain("Gadget ring");
  expect(gadgets[1].textContent).toContain("Gadget boost");
  expect(within(leftColumn).getByText("3 / 6 slots")).toBeTruthy();
});

it("excludes the current build and navigates after an accessible selection", async () => {
  const user = userEvent.setup();
  route("/compare?left=left");
  await user.click(screen.getByRole("combobox", { name: "Search community builds" }));
  expect(screen.queryByRole("option", { name: /Sonic speed line/ })).toBeNull();
  await user.click(screen.getByRole("option", { name: /Shadow mixed line/ }));
  expect(screen.getByRole("article", { name: "Left build: Sonic speed line" })).toBeTruthy();
  expect(screen.getByRole("article", { name: "Right build: Shadow mixed line" })).toBeTruthy();
});

it("ignores Enter while a new comparison search is waiting to run", () => {
  vi.useFakeTimers();
  try {
    const fallback = vi.mocked(useLoad).getMockImplementation()!;
    const match = { ...right, id: "drift", title: "Drift practice" };
    vi.mocked(useLoad).mockImplementation((path, refresh) => {
      if (path.includes("search=Drift")) return { data: { items: [match], total: 1 }, loading: false, error: "" };
      if (path === "/builds/drift") return { data: match, loading: false, error: "" };
      return fallback(path, refresh);
    });
    route("/compare?left=left");
    const input = screen.getByRole("combobox");
    fireEvent.focus(input);
    expect(screen.getByRole("option", { name: /Shadow mixed line/ })).toBeTruthy();
    fireEvent.change(input, { target: { value: "Drift" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByText("Searching builds…")).toBeTruthy();
    expect(screen.queryByRole("option")).toBeNull();
    expect(screen.queryByText("No other builds found.")).toBeNull();
    act(() => { vi.advanceTimersByTime(250); });
    expect(screen.getByRole("option", { name: /Drift practice/ })).toBeTruthy();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByRole("article", { name: "Right build: Drift practice" })).toBeTruthy();
  } finally {
    vi.useRealTimers();
  }
});

it("resets the keyboard selection when switching to My Builds", async () => {
  auth.user = { id: "b" };
  const fallback = vi.mocked(useLoad).getMockImplementation()!;
  vi.mocked(useLoad).mockImplementation((path, refresh) => path.startsWith("/builds?") && !path.includes("mine=true")
    ? { data: { items: [right, { ...right, id: "other", title: "Other setup" }], total: 2 }, loading: false, error: "" }
    : fallback(path, refresh));
  const user = userEvent.setup();
  route("/compare?left=left");
  await user.click(screen.getByRole("combobox"));
  await user.keyboard("{ArrowDown}");
  expect(screen.getByRole("option", { selected: true, name: /Other setup/ })).toBeTruthy();
  await user.click(screen.getByRole("checkbox", { name: /Search My Builds/ }));
  await user.click(screen.getByRole("combobox", { name: "Search My Builds" }));
  expect(screen.getByRole("option", { selected: true, name: /Shadow mixed line/ })).toBeTruthy();
});

it("marks changed racer, patch, rear part, composition, and gadget positions", () => {
  route("/compare?left=left&right=right");
  ["Racer", "Patch", "Machine composition", "REAR part", "Gadget 1", "Gadget 2"].forEach((label) =>
    expect(document.querySelector(`[data-difference="${label}"]`)).not.toBeNull());
  expect(document.querySelector('[data-difference="FRONT part"]')).toBeNull();
  expect(document.querySelector('[data-difference="TIRES part"]')).toBeNull();
});

it("compares Board and Standard builds without dereferencing a missing tire", () => {
  const boardPart = (type: "FRONT" | "REAR") => ({
    ...part(type, "board"), racingType: "BOOST" as const,
  });
  const board: Build = { ...left, frontPart: boardPart("FRONT"), rearPart: boardPart("REAR"), tirePart: null };

  expect(buildDiff(board, left)).toMatchObject({ machineType: true, tires: true });
});

it("does not mark matching values as different", () => {
  expect(buildDiff(left, { ...left, id: "another" })).toMatchObject({
    racer: false, patch: false, front: false, rear: false, tires: false, composition: false, plate: false,
  });
  expect(buildDiff(left, { ...left, id: "another" }).gadgetAt(0)).toBe(false);
});

it("shows map differences and shared selections even when the racing setup is identical", () => {
  const maps: RaceMap[] = ["E-Stadium", "Sky Road"].map((name, index) => ({
    id: String(index), name, category: "MAIN_COURSE", contentPack: null, imagePath: null, catalogOrder: index,
  }));
  const selectedLeft: Build = { ...left, mapRecommendations: { mode: "SELECTED", maps } };
  const selectedRight: Build = { ...left, id: "right", title: "Same setup, one map",
    mapRecommendations: { mode: "SELECTED", maps: [maps[0]] } };
  const original = vi.mocked(useLoad).getMockImplementation()!;
  vi.mocked(useLoad).mockImplementation((path, ...rest) => path === "/builds/left"
    ? { data: selectedLeft, loading: false, error: "" } : path === "/builds/right"
      ? { data: selectedRight, loading: false, error: "" } : original(path, ...rest));
  route("/compare?left=left&right=right");
  expect(document.querySelectorAll('[data-difference="Recommended maps"]')).toHaveLength(2);
  expect(screen.getAllByText("Common: E-Stadium")).toHaveLength(2);
  expect(screen.getByText("Only this build: Sky Road")).toBeTruthy();
  expect(screen.getByText("Only this build: None")).toBeTruthy();
  document.querySelectorAll(".compare-column").forEach(column =>
    expect(column.lastElementChild?.textContent).toContain("Recommended maps"));
  expect(buildDiff(selectedLeft, { ...selectedLeft, mapRecommendations: { mode: "SELECTED", maps: [...maps].reverse() } }).maps.different).toBe(false);
});

it("shows safe states for missing, invalid, and repeated build IDs", () => {
  const missing = route("/compare");
  expect(screen.getByText("Choose a build first.")).toBeTruthy();
  missing.unmount();
  const invalid = route("/compare?left=missing&right=right");
  expect(screen.getByRole("alert").textContent).toContain("Build not found");
  invalid.unmount();
  route("/compare?left=left&right=left");
  expect(screen.getByText("Choose two different builds.")).toBeTruthy();
});

it("creates refresh-compatible URLs and starts Compare from the current detail build", () => {
  expect(compareUrl("left id", "right/id")).toBe("/compare?left=left+id&right=right%2Fid");
  const html = renderToStaticMarkup(<MemoryRouter initialEntries={["/builds/left"]}>
    <Routes><Route path="/builds/:id" element={<BuildDetails />} /></Routes>
  </MemoryRouter>);
  expect(html).toContain('href="/compare?left=left"');
  expect(html).toContain(">Compare</a>");
  route(compareUrl(left.id, right.id));
  expect(vi.mocked(useLoad)).toHaveBeenCalledWith("/builds/left");
  expect(vi.mocked(useLoad)).toHaveBeenCalledWith("/builds/right");
});
