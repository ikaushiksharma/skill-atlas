import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createRoot } from "react-dom/client";
import { ManageDialog, type ManageRequest } from "./manage";
import {
  ArrowDownToLine,
  ArrowUpRight,
  ArrowDownAZ,
  Blocks,
  BookOpen,
  Box,
  Check,
  ChevronRight,
  CircleHelp,
  Code2,
  Command,
  Copy,
  FileCode2,
  Folder,
  Globe2,
  HardDrive,
  Keyboard,
  Layers3,
  Link2,
  Loader2,
  Menu,
  Monitor,
  Moon,
  Package,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupButton,
} from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipProvider,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
  EmptyContent,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import {
  filterSkills,
  unique,
  downloadInventory,
  shortPath,
} from "@/lib/inventory";
import type { Inventory, Skill } from "./types";

const setNotice = (message: string) => toast(message);
const blankFilters = { query: "", pack: "", scope: "", agent: "", state: "" };
const safeStorage = {
  get(key: string) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, val: string) {
    try {
      localStorage.setItem(key, val);
    } catch {}
  },
};
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
const mod = isMac ? "⌘" : "Ctrl";

// Render once at double resolution so searching doesn't redraw the landscape.
function LibraryTerrain() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, 900, 240);
    for (let row = 0; row < 88; row++) {
      const depth = row / 88;
      const crest = 510 + 110 * Math.sin(depth * 5);
      for (let col = -140; col <= 140; col++) {
        const x = 450 + col * (3.3 + depth * 2.5);
        const distance = (x - crest) / (125 + depth * 90);
        const ridge = Math.exp(-(distance ** 2));
        const ripple = Math.sin(x / 43 + depth * 10) * 13
          + Math.cos(x / 21 - depth * 7) * 5;
        const y = 151 + depth * 124 - ridge * (128 - depth * 64 + ripple)
          + 18 * Math.sin(x / 80 - depth * 6);
        const light = ridge * (1 - depth);
        ctx.fillStyle = light > 0.76 ? "#69baff" : "#176cff";
        ctx.globalAlpha = 0.28 + light * 0.69;
        ctx.beginPath();
        ctx.arc(x, y, 0.82 + depth * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, []);
  return <canvas ref={canvas} className="library-terrain" width={1800} height={480} aria-hidden="true" />;
}

function Hint({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
function Filter({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <Select
      value={value || "all"}
      onValueChange={(v) => onChange(v === "all" ? "" : v)}
    >
      <SelectTrigger aria-label={label} className="filter-select">
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent position="popper" align="start">
        <SelectGroup>
          <SelectItem value="all">{label}</SelectItem>
          {options.map((v) => (
            <SelectItem value={v} key={v}>
              {v}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
function SkillMark({ pack }: { pack: string }) {
  const Icon = /design|interface|taste|animate|transition|emil|benji/i.test(
    pack,
  )
    ? Sparkles
    : /code|browser|prisma|nest|dev/i.test(pack)
      ? Code2
      : /standalone|built-in/i.test(pack)
        ? FileCode2
        : Box;
  return (
    <span className="skill-mark">
      <Icon aria-hidden="true" strokeWidth={1.65} />
    </span>
  );
}
function StateBadge({ state }: { state: string }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "state-badge",
        state === "Broken" && "state-broken",
        state === "Cached" && "state-cached",
      )}
    >
      <span className="state-dot" />
      {state}
    </Badge>
  );
}
function SkillCard({
  skill,
  selected,
  onOpen,
}: {
  skill: Skill;
  selected: boolean;
  onOpen: () => void;
}) {
  const agents = unique(skill.locations.map((l) => l.agent)),
    scopes = unique(skill.locations.map((l) => l.scope));
  return (
    <Card
      className={cn("skill-card", selected && "is-selected")}
      data-skill-id={skill.id}
    >
      <CardHeader>
        <div className="card-top">
          <SkillMark pack={skill.pack} />
          <div className="card-states">
            {unique(skill.locations.map((l) => l.state)).map((state) => (
              <StateBadge key={state} state={state} />
            ))}
          </div>
        </div>
        <CardTitle>
          {skill.name}
          <ArrowUpRight aria-hidden="true" />
        </CardTitle>
        <CardDescription>
          {skill.description || "No description provided in this skill."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="pack-line">
          <Package aria-hidden="true" />
          <span title={skill.pack}>{skill.pack}</span>
        </div>
      </CardContent>
      <CardFooter>
        <div className="agent-line">
          {agents.map((a) => (
            <span key={a} className="agent-label">
              <span className="agent-symbol">
                {a === "Claude Code"
                  ? "✳"
                  : a === "Codex"
                    ? "⌘"
                    : a === "Shared"
                      ? "◈"
                      : "◇"}
              </span>
              {a}
            </span>
          ))}
        </div>
        <div className="scope-line">
          {scopes.map((scope) => (
            <Badge variant="secondary" key={scope}>
              {scope === "Global" ? <Globe2 /> : <Folder />}
              {scope}
            </Badge>
          ))}
        </div>
      </CardFooter>
      <Button
        variant="card"
        className="skill-open"
        onClick={onOpen}
        aria-label={`Inspect ${skill.name}`}
        aria-haspopup="dialog"
        aria-expanded={selected}
      >
        <span className="sr-only">Inspect {skill.name}</span>
      </Button>
    </Card>
  );
}
function CopyAction({
  value,
  onCopy,
  compact = false,
}: {
  value: string;
  onCopy: (s: string) => Promise<boolean>;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <Button
      variant={compact ? "ghost" : "outline"}
      size={compact ? "icon-sm" : "sm"}
      aria-label={
        compact ? (copied ? "Copied file path" : "Copy file path") : undefined
      }
      onClick={async () => {
        if (await onCopy(value)) setCopied(true);
      }}
    >
      <span className="icon-swap" data-copied={copied} aria-hidden="true">
        <Copy />
        <Check />
      </span>
      {!compact && (copied ? "Copied" : "Copy")}
    </Button>
  );
}
function SkillInspector({
  skill,
  home,
  onCopied,
  onManage,
  snapshot,
}: {
  skill: Skill;
  home: string;
  onCopied: (s: string) => Promise<boolean>;
  onManage: (request: ManageRequest) => void;
  snapshot: boolean;
}) {
  return (
    <>
      <SheetHeader className="inspector-heading">
        <span className="section-label">Skill inspector</span>
        <SkillMark pack={skill.pack} />
        <SheetTitle>{skill.name}</SheetTitle>
        <SheetDescription>
          {skill.description || "No description provided."}
        </SheetDescription>
        <div className="inspector-source">
          <Package />
          <span>{skill.pack}</span>
        </div>
      </SheetHeader>
      <Tabs defaultValue="overview" className="inspector-tabs" key={skill.id}>
        <TabsList variant="line">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="instructions">Instructions</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">
          <div className="inspector-section">
            <h3>Available to</h3>
            <div className="badge-wrap">
              {unique(skill.locations.map((l) => l.agent)).map((a) => (
                <Badge key={a} variant="secondary">
                  {a}
                </Badge>
              ))}
            </div>
            <p className="helper">
              Based on installation folders. Shared skills live in a common
              directory; runtime support and plugin activation aren't verified.
            </p>
          </div>
          <Separator />
          <div className="inspector-section">
            <div className="section-row">
              <h3>Installations</h3>
              <span>{skill.locations.length}</span>
            </div>
            {skill.locations.map((l) => (
              <div className="install-location" key={l.path}>
                <div className="location-title">
                  <span>{l.agent}</span>
                  <StateBadge state={l.state} />
                </div>
                <div className="location-meta">
                  {l.scope === "Global" ? <Globe2 /> : <Folder />}
                  {l.scope}
                  {l.version && <span>Version {l.version}</span>}
                  {l.linked && (
                    <span>
                      <Link2 />
                      Linked
                    </span>
                  )}
                </div>
                <div className="path-row">
                  <code>{shortPath(l.path, home)}</code>
                  <Hint label="Copy file path">
                    <CopyAction compact value={l.path} onCopy={onCopied} />
                  </Hint>
                </div>
                {l.linked && (
                  <div className="resolved-path">
                    <span>Resolves to</span>
                    <code>{shortPath(l.canonical, home)}</code>
                  </div>
                )}
                {l.project && (
                  <div className="resolved-path">
                    <span>Project</span>
                    <code>{shortPath(l.project, home)}</code>
                  </div>
                )}
                {!snapshot && (
                  <div className="location-actions">
                    {l.control?.supported && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          onManage({
                            action: "toggle",
                            skill,
                            location: l,
                            enabled: !l.control?.enabled,
                          })
                        }
                      >
                        {l.control.enabled
                          ? `Disable for ${l.control.agent}`
                          : `Enable for ${l.control.agent}`}
                      </Button>
                    )}
                    {!l.cached && !l.path.includes("/.system/") && (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            onManage({ action: "move", skill, location: l })
                          }
                        >
                          Move
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            onManage({ action: "remove", skill, location: l })
                          }
                        >
                          Remove
                        </Button>
                      </>
                    )}
                    {l.control?.supported && (
                      <span className="control-state">
                        {l.control.agent} setting:{" "}
                        {l.control.enabled
                          ? l.control.setting && l.control.setting !== "on"
                            ? l.control.setting
                            : "enabled"
                          : "disabled"}
                      </span>
                    )}
                  </div>
                )}
                {!snapshot && !l.control?.supported && l.control?.reason && (
                  <p className="manage-hint">{l.control.reason}</p>
                )}
              </div>
            ))}
          </div>
        </TabsContent>
        <TabsContent value="instructions">
          <div className="instructions-heading">
            <span>SKILL.md</span>
            <CopyAction value={skill.content} onCopy={onCopied} />
          </div>
          <pre className="instructions">
            {skill.content || "This skill file is missing or unreadable."}
          </pre>
        </TabsContent>
      </Tabs>
    </>
  );
}
function App() {
  const [data, setData] = useState<Inventory | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const [filters, setFilters] = useState(blankFilters),
    [selected, setSelected] = useState<string | null>(null),
    [sort, setSort] = useState("name");
  const [theme, setTheme] = useState(
    () => safeStorage.get("skill-atlas-theme") || "dark",
  );
  const [manage, setManage] = useState<ManageRequest | null>(null);
  const [dialog, setDialog] = useState<"shortcuts" | "coverage" | null>(null),
    [mobileNav, setMobileNav] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null),
    keyboardMode = useRef(false),
    previousCard = useRef<HTMLElement | null>(null);
  const snapshot = !!window.SKILL_ATLAS_SNAPSHOT;
  const load = useCallback(
    async (refresh = false) => {
      setLoading(true);
      setError("");
      try {
        const response = snapshot
          ? null
          : await fetch("/api/skills" + (refresh ? "?refresh=1" : ""));
        if (response && !response.ok)
          throw new Error("Could not read your skill inventory.");
        const result: Inventory =
          window.SKILL_ATLAS_SNAPSHOT || (await response!.json());
        setData(result);
        if (refresh) setNotice("Inventory is up to date");
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load skills.");
      } finally {
        setLoading(false);
      }
    },
    [snapshot],
  );
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const root = document.documentElement;
      root.classList.add("theme-switching");
      document.documentElement.classList.toggle(
        "dark",
        theme === "dark" || (theme === "system" && media.matches),
      );
      document.documentElement.style.colorScheme =
        theme === "system" ? (media.matches ? "dark" : "light") : theme;
      void document.body.offsetHeight;
      requestAnimationFrame(() =>
        requestAnimationFrame(() => root.classList.remove("theme-switching")),
      );
    };
    apply();
    media.addEventListener("change", apply);
    safeStorage.set("skill-atlas-theme", theme);
    return () => media.removeEventListener("change", apply);
  }, [theme]);
  const visible = useMemo(() => {
    const list = filterSkills(data?.skills || [], filters);
    return [...list].sort((a, b) =>
      sort === "pack"
        ? a.pack.localeCompare(b.pack) || a.name.localeCompare(b.name)
        : sort === "installations"
          ? b.locations.length - a.locations.length ||
            a.name.localeCompare(b.name)
          : a.name.localeCompare(b.name),
    );
  }, [data, filters, sort]);
  const skill = data?.skills.find((s) => s.id === selected);
  const lastSkill = useRef<Skill | undefined>(undefined);
  if (skill) lastSkill.current = skill;
  const inspectorSkill = skill || lastSkill.current;
  const lastDialog = useRef(dialog);
  if (dialog) lastDialog.current = dialog;
  const shownDialog = dialog || lastDialog.current;
  const packs = useMemo(() => {
    const counts = new Map<string, number>();
    data?.skills.forEach((s) =>
      counts.set(s.pack, (counts.get(s.pack) || 0) + 1),
    );
    return [...counts].sort(([a], [b]) => a.localeCompare(b));
  }, [data]);
  const setFilter = (key: keyof typeof filters, value: string) =>
    setFilters((f) => ({ ...f, [key]: value }));
  const openSkill = (id: string) => {
    previousCard.current = document.activeElement as HTMLElement;
    setSelected(id);
  };
  const closeSkill = () => {
    setSelected(null);
    requestAnimationFrame(() =>
      previousCard.current?.focus({ preventScroll: true }),
    );
  };
  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setNotice("Copied to clipboard");
      return true;
    } catch {
      setNotice("Clipboard access is unavailable in this browser");
      return false;
    }
  };
  useEffect(() => {
    const pointer = () => {
      keyboardMode.current = false;
      document.documentElement.removeAttribute("data-keyboard");
    };
    const key = (e: KeyboardEvent) => {
      keyboardMode.current = true;
      document.documentElement.dataset.keyboard = "true";
      const target = e.target as HTMLElement,
        typing = target.matches('input,textarea,[contenteditable="true"]');
      if (manage) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (selected) closeSkill();
        if (dialog) setDialog(null);
        requestAnimationFrame(() => searchRef.current?.focus());
        return;
      }
      if (e.key === "Escape") {
        if (
          document.querySelector(
            "[data-slot=select-content], [data-slot=dropdown-menu-content]",
          )
        )
          return;
        if (dialog) {
          setDialog(null);
          return;
        }
        if (selected) {
          closeSkill();
          return;
        }
        if (mobileNav) {
          setMobileNav(false);
          return;
        }
        if (typing) {
          searchRef.current?.blur();
          return;
        }
        setFilters(blankFilters);
        setMobileNav(false);
        return;
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "/") {
        e.preventDefault();
        if (selected) closeSkill();
        if (dialog) setDialog(null);
        requestAnimationFrame(() => searchRef.current?.focus());
      }
      if (e.key === "?") {
        e.preventDefault();
        setDialog("shortcuts");
      }
      if (
        !selected &&
        !dialog &&
        ["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(e.key) &&
        target.closest("[data-skill-id]")
      ) {
        const cards = Array.from(
          document.querySelectorAll<HTMLElement>(".skill-open"),
        );
        const current = cards.indexOf(
          target.closest(".skill-open") as HTMLElement,
        );
        const grid = document.querySelector(".skill-grid");
        const cols = grid
          ? getComputedStyle(grid).gridTemplateColumns.split(" ").length
          : 1;
        const step =
          e.key === "ArrowRight"
            ? 1
            : e.key === "ArrowLeft"
              ? -1
              : e.key === "ArrowDown"
                ? cols
                : -cols;
        const next = cards[current + step];
        if (next) {
          e.preventDefault();
          next.focus();
        }
      }
    };
    document.addEventListener("keydown", key, true);
    document.addEventListener("pointerdown", pointer, true);
    return () => {
      document.removeEventListener("keydown", key, true);
      document.removeEventListener("pointerdown", pointer, true);
    };
  }, [selected, dialog, mobileNav, manage]);
  const activeCount = [
    filters.query,
    filters.pack,
    filters.scope,
    filters.agent,
    filters.state,
  ].filter(Boolean).length;
  const nav = (
    <>
      <div className="brand">
        <span className="brand-symbol">
          <Layers3 strokeWidth={1.7} />
        </span>
        <span>
          Skill Atlas<span className="brand-subtitle">Agent skill manager</span>
        </span>
      </div>
      <nav aria-label="Skill library">
        <span className="nav-heading">Workspace</span>
        <Button
          variant="ghost"
          className={cn("nav-item", !filters.pack && "nav-selected")}
          onClick={() => {
            setFilter("pack", "");
            setMobileNav(false);
          }}
        >
          <Blocks data-icon="inline-start" />
          All skills
          <span className="nav-count">{data?.stats.skills ?? "—"}</span>
        </Button>
        <div className="nav-section">
          <span className="nav-heading">Packs & sources</span>
          <span className="nav-heading-count">{packs.length}</span>
        </div>
        <div className="pack-nav">
          {packs.map(([p, n]) => (
            <Button
              variant="ghost"
              className={cn(
                "nav-item pack-item",
                filters.pack === p && "nav-selected",
              )}
              key={p}
              title={p}
              onClick={() => {
                setFilter("pack", p);
                setMobileNav(false);
              }}
            >
              <Package data-icon="inline-start" />
              <span className="truncate">{p}</span>
              <span className="nav-count">{n}</span>
            </Button>
          ))}
        </div>
      </nav>
      <div className="sidebar-bottom">
        <Button
          variant="ghost"
          className="nav-item"
          onClick={() => setDialog("coverage")}
        >
          <HardDrive data-icon="inline-start" />
          Scan coverage
          <ChevronRight data-icon="inline-end" />
        </Button>
        <div className="local-status">
          <span className="status-dot" />
          <span>On your machine</span>
          <ShieldCheck />
        </div>
      </div>
    </>
  );
  return (
    <TooltipProvider delayDuration={400} skipDelayDuration={400}>
      <div className="app-shell">
        <aside className="sidebar">{nav}</aside>
        <div className="workspace">
          <header className="topbar">
            <div className="breadcrumb">
              <Button
                variant="ghost"
                size="icon-sm"
                className="mobile-menu"
                aria-label="Open navigation"
                onClick={() => setMobileNav(true)}
              >
                <Menu />
              </Button>
              <span className="breadcrumb-icon">
                <BookOpen />
              </span>
              <span>Library</span>
              <ChevronRight />
              <span className="breadcrumb-current">
                {filters.pack || "All skills"}
              </span>
            </div>
            <div className="topbar-actions">
              <span className="local-pill">
                <span className="status-dot" />
                Local workspace
              </span>
              <Separator orientation="vertical" className="h-4" />
              <Hint label={`Keyboard shortcuts (?)`}>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Keyboard shortcuts"
                  onClick={() => setDialog("shortcuts")}
                >
                  <Keyboard />
                </Button>
              </Hint>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Change theme"
                  >
                    {theme === "system" ? (
                      <Monitor />
                    ) : theme === "dark" ? (
                      <Moon />
                    ) : (
                      <Sun />
                    )}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Appearance</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuRadioGroup
                    value={theme}
                    onValueChange={setTheme}
                  >
                    <DropdownMenuRadioItem value="light">
                      <Sun />
                      Light
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="dark">
                      <Moon />
                      Dark
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="system">
                      <Monitor />
                      System
                    </DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>
          <main id="main-content">
            <section className="library-intro" aria-labelledby="library-title">
              <LibraryTerrain />
              <div className="page-heading">
                <div>
                  <div className="title-row">
                    <h1 id="library-title">{filters.pack || "Skill library"}</h1>
                  </div>
                  <p>Browse global and project skills across your agents.</p>
                </div>
                <div className="page-actions">
                  {!snapshot && (
                    <Button
                      onClick={() => setManage({ action: "install" })}
                    >
                      Install skill
                      <ArrowUpRight data-icon="inline-end" />
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    onClick={() => data && downloadInventory(data, visible)}
                    disabled={!data}
                    aria-label="Export JSON"
                  >
                    <ArrowDownToLine data-icon="inline-start" />
                    Export
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => load(true)}
                    disabled={loading || snapshot}
                  >
                    <RefreshCw
                      data-icon="inline-start"
                      className={cn(loading && "spin")}
                    />
                    {snapshot
                      ? "Saved snapshot"
                      : loading
                        ? "Scanning…"
                        : "Rescan"}
                  </Button>
                </div>
              </div>
              <dl className="library-stats" aria-label="Library overview">
                <div><dt>Skills</dt><dd>{data?.stats.skills ?? "—"}</dd></div>
                <div><dt>Packs & sources</dt><dd>{data?.stats.packs ?? "—"}</dd></div>
                <div><dt>Agents</dt><dd>{data?.agents.length ?? "—"}</dd></div>
                <div><dt>Installations</dt><dd>{data?.stats.installations ?? "—"}</dd></div>
              </dl>
            </section>
            <div className="filterbar">
              <InputGroup className="library-search">
                <InputGroupAddon>
                  <Search />
                </InputGroupAddon>
                <InputGroupInput
                  ref={searchRef}
                  id="search"
                  aria-label="Search skills"
                  placeholder="Search skills, packs, or paths…"
                  value={filters.query}
                  onChange={(e) => setFilter("query", e.target.value)}
                />
                <InputGroupAddon align="inline-end">
                  {filters.query ? (
                    <InputGroupButton
                      size="icon-xs"
                      aria-label="Clear search"
                      onClick={() => setFilter("query", "")}
                    >
                      <X />
                    </InputGroupButton>
                  ) : (
                    <kbd>{mod} K</kbd>
                  )}
                </InputGroupAddon>
              </InputGroup>
              <div className="filter-options">
                <Filter
                  label="All agents"
                  value={filters.agent}
                  options={data?.agents || []}
                  onChange={(v) => setFilter("agent", v)}
                />
                <Filter
                  label="All scopes"
                  value={filters.scope}
                  options={["Global", "Project"]}
                  onChange={(v) => setFilter("scope", v)}
                />
                <Filter
                  label="All states"
                  value={filters.state}
                  options={["Installed", "Cached", "Broken"]}
                  onChange={(v) => setFilter("state", v)}
                />
              </div>
            </div>
            <div className="results-bar">
              <div className="result-summary" role="status">
                {loading && !data ? (
                  "Reading your library…"
                ) : (
                  <>
                    <span>{visible.length} skills</span>
                    {activeCount > 0 && (
                      <>
                        <span className="result-divider" />
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setFilters(blankFilters)}
                        >
                          Clear filters
                          <X data-icon="inline-end" />
                        </Button>
                      </>
                    )}
                  </>
                )}
              </div>
              <div className="result-tools">
                <span className="installation-count">
                  {data?.stats.installations ?? "—"} installations
                </span>
                <Separator orientation="vertical" className="h-3" />
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" aria-label="Sort skills">
                      <ArrowDownAZ data-icon="inline-start" />
                      {sort === "pack"
                        ? "Pack"
                        : sort === "installations"
                          ? "Installations"
                          : "Name"}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel>Sort by</DropdownMenuLabel>
                    <DropdownMenuRadioGroup
                      value={sort}
                      onValueChange={setSort}
                    >
                      <DropdownMenuRadioItem value="name">
                        Name
                      </DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="pack">
                        Pack
                      </DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="installations">
                        Most installations
                      </DropdownMenuRadioItem>
                    </DropdownMenuRadioGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
            {error && (
              <Alert variant="destructive">
                <CircleHelp />
                <AlertTitle>Couldn't load your library</AlertTitle>
                <AlertDescription>
                  {error} Use Rescan to try again.
                </AlertDescription>
              </Alert>
            )}
            <div className="skill-grid">
              {loading && !data
                ? Array.from({ length: 9 }, (_, i) => (
                    <Skeleton key={i} className="h-64 rounded-xl" />
                  ))
                : visible.map((s) => (
                    <SkillCard
                      key={s.id}
                      skill={s}
                      selected={selected === s.id}
                      onOpen={() => openSkill(s.id)}
                    />
                  ))}
            </div>
            {!loading && !error && visible.length === 0 && (
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Search />
                  </EmptyMedia>
                  <EmptyTitle>
                    {data?.skills.length
                      ? "No matching skills"
                      : "Your library is empty"}
                  </EmptyTitle>
                  <EmptyDescription>
                    {data?.skills.length
                      ? "Try a different search, or clear your filters to see the full library."
                      : "Check Scan coverage, or start the CLI with --root pointing to a workspace that contains skills."}
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button
                    variant="outline"
                    onClick={() =>
                      data?.skills.length
                        ? setFilters(blankFilters)
                        : setDialog("coverage")
                    }
                  >
                    {data?.skills.length ? "Clear filters" : "Scan coverage"}
                  </Button>
                </EmptyContent>
              </Empty>
            )}
            <footer className="library-footer">
              <span>
                <ShieldCheck />
                {snapshot
                  ? "Saved snapshot · Management is available in the live app."
                  : "Local skill management · Changes are reviewed before applying."}
              </span>
              <span>
                {data &&
                  `Scanned ${new Date(data.scannedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`}
              </span>
            </footer>
          </main>
        </div>
      </div>
      <Sheet open={!!skill} onOpenChange={(v) => !v && closeSkill()}>
        <SheetContent
          className="skill-inspector"
          onOpenAutoFocus={(e) => {
            if (!keyboardMode.current) e.preventDefault();
          }}
          onCloseAutoFocus={(e) => e.preventDefault()}
        >
          {inspectorSkill && (
            <SkillInspector
              skill={inspectorSkill}
              home={data!.home}
              onCopied={copy}
              onManage={setManage}
              snapshot={snapshot}
            />
          )}
        </SheetContent>
      </Sheet>
      <Sheet open={mobileNav} onOpenChange={setMobileNav}>
        <SheetContent side="left" className="mobile-sidebar">
          <SheetHeader className="sr-only">
            <SheetTitle>Navigation</SheetTitle>
            <SheetDescription>Browse packs and skills</SheetDescription>
          </SheetHeader>
          {nav}
        </SheetContent>
      </Sheet>
      <Dialog open={!!dialog} onOpenChange={(v) => !v && setDialog(null)}>
        <DialogContent className="utility-dialog">
          <DialogHeader>
            <DialogTitle>
              {shownDialog === "shortcuts"
                ? "A little faster, with keys"
                : "Scan coverage"}
            </DialogTitle>
            <DialogDescription>
              {shownDialog === "shortcuts"
                ? "Keep your hands on the keyboard."
                : "An inventory of supported locations on this machine."}
            </DialogDescription>
          </DialogHeader>
          {shownDialog === "shortcuts" ? (
            <div className="shortcut-list">
              {[
                [` ${mod} K`, "Focus search"],
                ["/", "Focus search"],
                ["↑ ↓ ← →", "Move between skill cards"],
                ["Enter", "Inspect a focused skill"],
                ["Esc", "Close panel, or reset filters"],
                ["?", "Show keyboard shortcuts"],
              ].map(([key, label]) => (
                <div key={key}>
                  <span>{label}</span>
                  <kbd>{key}</kbd>
                </div>
              ))}
            </div>
          ) : (
            <div className="coverage-content">
              <h3>Global skills</h3>
              <code>{data?.home}</code>
              <h3>Project roots</h3>
              {data?.roots.map((r) => (
                <code key={r}>{r}</code>
              ))}
              <p>
                Searches {data?.depth} project levels deep, plus ancestor skill
                folders. Hidden project folders, dependencies, build output, and
                directory symlinks are skipped.
              </p>
              <p>
                Restart with <code>--root /path/to/workspace</code> to scan
                another location. Cached plugins may include multiple versions
                and aren't verified enabled.
              </p>
              {snapshot && (
                <p>
                  This is a saved snapshot. Regenerate it with the CLI to update
                  the inventory.
                </p>
              )}
              {!!data?.warnings.length && (
                <Alert>
                  <CircleHelp />
                  <AlertTitle>{data.warnings.length} scan notices</AlertTitle>
                  <AlertDescription>
                    {data.warnings.map((w) => (
                      <p key={w.path}>
                        {w.path}: {w.message}
                      </p>
                    ))}
                  </AlertDescription>
                </Alert>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
      {data && (
        <ManageDialog
          request={manage}
          data={data}
          onClose={() => setManage(null)}
          onApplied={(updated, message) => {
            setData(updated);
            setNotice(message);
          }}
        />
      )}
      <Toaster
        theme={
          theme === "dark" ? "dark" : theme === "light" ? "light" : "system"
        }
        position="bottom-center"
        duration={2600}
      />
    </TooltipProvider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
