import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Loader2, TriangleAlert } from "lucide-react";
import type { Inventory, Location, Skill } from "./types";
export type ManageRequest = {
  action: "install" | "move" | "remove" | "toggle";
  skill?: Skill;
  location?: Location;
  enabled?: boolean;
};
type Preview = { id: string; summary: string; details: string[] };
export function ManageDialog({
  request,
  data,
  onClose,
  onApplied,
}: {
  request: ManageRequest | null;
  data: Inventory;
  onClose: () => void;
  onApplied: (data: Inventory, message: string) => void;
}) {
  const [scope, setScope] = useState("Global"),
    [agent, setAgent] = useState("Codex"),
    [project, setProject] = useState(""),
    [source, setSource] = useState(""),
    [choice, setChoice] = useState(""),
    [choices, setChoices] = useState<string[]>([]),
    [preview, setPreview] = useState<Preview | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const projects = [
    ...new Set([...data.roots, ...(data.projects || [])]),
  ].filter((p) => p !== data.home);
  useEffect(() => {
    if (!request) return;
    setScope(
      request.action === "move" && request.location?.scope === "Global"
        ? "Project"
        : "Global",
    );
    setAgent(
      request.location?.agent === "Claude Code" ? "Claude Code" : "Codex",
    );
    setProject(projects[0] || "");
    setSource("");
    setChoice("");
    setChoices([]);
    setPreview(null);
    setError("");
  }, [request]);
  async function call(payload: Record<string, unknown>) {
    const session = await fetch("/api/session").then((r) => r.json());
    const r = await fetch("/api/manage", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Skill-Atlas-Token": session.token,
      },
      body: JSON.stringify(payload),
    });
    const body = await r.json();
    if (!r.ok) throw new Error(body.error || "Action failed.");
    return body;
  }
  async function review() {
    if (!request) return;
    setBusy(true);
    setError("");
    try {
      const result = await call({
        phase: "preview",
        action: request.action,
        skillId: request.skill?.id,
        locationPath: request.location?.path,
        enabled: request.enabled,
        scope,
        project,
        agent,
        source,
        skillFolder: choice,
      });
      if (result.choices) {
        setChoices(result.choices);
        setChoice(result.choices[0]);
      } else setPreview(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  }
  async function apply() {
    if (!preview) return;
    setBusy(true);
    setError("");
    try {
      const result = await call({ phase: "apply", id: preview.id });
      onApplied(result.inventory, result.message);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed.");
      setPreview(null);
    } finally {
      setBusy(false);
    }
  }
  const title =
    request?.action === "install"
      ? "Install a skill"
      : request?.action === "move"
        ? "Move installation"
        : request?.action === "remove"
          ? "Remove installation"
          : request?.enabled
            ? "Enable skill"
            : "Disable skill";
  return (
    <Dialog
      open={!!request}
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent className="utility-dialog management-dialog">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {preview
              ? "Review the exact change before applying it."
              : request?.action === "install"
                ? "Install from a local folder or public GitHub repository."
                : `${request?.skill?.name || ""} · ${request?.location?.agent || ""}`}
          </DialogDescription>
        </DialogHeader>
        {preview ? (
          <div className="management-preview">
            <strong>{preview.summary}</strong>
            {preview.details.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        ) : (
          <div className="management-fields">
            {request?.action === "install" && (
              <>
                <label htmlFor="install-source">Source</label>
                <Input
                  id="install-source"
                  value={source}
                  onChange={(e) => {
                    setSource(e.target.value);
                    setChoices([]);
                    setChoice("");
                  }}
                  placeholder="owner/repository or /path/to/skill"
                />
                <p>
                  GitHub repositories are downloaded locally for review. A skill
                  pack can contain multiple skills.
                </p>
                <label>Agent</label>
                <Select value={agent} onValueChange={setAgent}>
                  <SelectTrigger aria-label="Install agent">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="Codex">Codex</SelectItem>
                      <SelectItem value="Claude Code">Claude Code</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
                {choices.length > 0 && (
                  <>
                    <label>Skill in pack</label>
                    <Select value={choice} onValueChange={setChoice}>
                      <SelectTrigger aria-label="Skill in pack">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {choices.map((c) => (
                            <SelectItem key={c} value={c}>
                              {c}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </>
                )}
              </>
            )}
            {(request?.action === "install" || request?.action === "move") && (
              <>
                <label>Destination scope</label>
                <Select value={scope} onValueChange={setScope}>
                  <SelectTrigger aria-label="Destination scope">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="Global">Global</SelectItem>
                      <SelectItem value="Project">Project</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
                {scope === "Project" && (
                  <>
                    <label>Project</label>
                    {projects.length ? (
                      <Select value={project} onValueChange={setProject}>
                        <SelectTrigger aria-label="Destination project">
                          <SelectValue placeholder="Choose a project" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {projects.map((p) => (
                              <SelectItem key={p} value={p}>
                                {p}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    ) : (
                      <p>
                        No projects found. Restart with --root pointing to a
                        project.
                      </p>
                    )}
                  </>
                )}
              </>
            )}
            {request?.action === "toggle" && (
              <p>{request.location?.control?.note}</p>
            )}
            {request?.action === "remove" && (
              <p>
                Removal moves this installation to a local trash folder. Other
                copies remain in place.
              </p>
            )}
          </div>
        )}
        {error && (
          <Alert variant="destructive">
            <TriangleAlert />
            <AlertTitle>Couldn’t complete the action</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <div className="management-actions">
          <Button
            variant="outline"
            onClick={() => (preview ? setPreview(null) : onClose())}
            disabled={busy}
          >
            {preview ? "Back" : "Cancel"}
          </Button>
          <Button
            variant={
              request?.action === "remove" && preview
                ? "destructive"
                : "default"
            }
            onClick={preview ? apply : review}
            disabled={
              busy ||
              (request?.action === "install" && !source) ||
              (scope === "Project" &&
                !project &&
                (request?.action === "move" || request?.action === "install"))
            }
          >
            {busy && <Loader2 className="spin" />}
            {busy ? "Working…" : preview ? "Apply change" : "Review change"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
