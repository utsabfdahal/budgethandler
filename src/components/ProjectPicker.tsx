import { useState } from "react";
import { toast } from "sonner";
import { useProjects } from "@/hooks/useProjects";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Loader2,
  FolderPlus,
  FolderOpen,
  Trash2,
  Hotel,
} from "lucide-react";

interface ProjectPickerProps {
  onProjectReady: (projectName: string) => void;
}

export function ProjectPicker({ onProjectReady }: ProjectPickerProps) {
  const {
    projects,
    currentProject,
    loading,
    createProject,
    switchProject,
    deleteProject,
  } = useProjects();

  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const [switching, setSwitching] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  // If there's already a current project, auto-proceed
  if (!loading && currentProject) {
    // Small delay to let the UI render
    setTimeout(() => onProjectReady(currentProject), 0);
  }

  const handleCreate = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setCreating(true);
    try {
      await createProject(trimmed);
      toast.success(`Project "${trimmed}" created`);
      setNewName("");
      onProjectReady(trimmed);
    } catch (err) {
      toast.error(typeof err === "string" ? err : String(err));
    } finally {
      setCreating(false);
    }
  };

  const handleSwitch = async (name: string) => {
    setSwitching(name);
    try {
      await switchProject(name);
      toast.success(`Switched to "${name}"`);
      onProjectReady(name);
    } catch (err) {
      toast.error(typeof err === "string" ? err : String(err));
    } finally {
      setSwitching(null);
    }
  };

  const handleDelete = async (name: string) => {
    try {
      await deleteProject(name);
      toast.success(`Project "${name}" deleted`);
      setConfirmDelete(null);
    } catch (err) {
      toast.error(typeof err === "string" ? err : String(err));
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-background)]">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--color-muted-foreground)]" />
      </div>
    );
  }

  // If current project exists, we already called onProjectReady above
  if (currentProject) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-background)]">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--color-muted-foreground)]" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--color-background)] p-4">
      <div className="w-full max-w-md space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--color-primary)]/10">
            <Hotel className="h-7 w-7 text-[var(--color-primary)]" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            Budget Handler
          </h1>
          <p className="text-sm text-[var(--color-muted-foreground)]">
            Create a new project or open an existing one to get started.
          </p>
        </div>

        {/* Create Project */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FolderPlus className="h-4 w-4" />
              New Project
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2">
              <div className="flex-1">
                <Label htmlFor="project-name" className="sr-only">
                  Project Name
                </Label>
                <Input
                  id="project-name"
                  placeholder="Enter project name…"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleCreate()}
                />
              </div>
              <Button onClick={handleCreate} disabled={creating || !newName.trim()}>
                {creating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Create"
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Existing Projects */}
        {projects.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FolderOpen className="h-4 w-4" />
                Open Existing Project
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {projects.map((name) => (
                  <div
                    key={name}
                    className="flex items-center gap-2 rounded-[var(--radius)] border px-3 py-2"
                  >
                    <span className="flex-1 font-medium text-sm">{name}</span>

                    {confirmDelete === name ? (
                      <div className="flex items-center gap-1">
                        <span className="text-xs text-[var(--color-destructive)]">
                          Delete?
                        </span>
                        <Button
                          size="sm"
                          variant="destructive"
                          className="h-7 text-xs"
                          onClick={() => handleDelete(name)}
                        >
                          Yes
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs"
                          onClick={() => setConfirmDelete(null)}
                        >
                          No
                        </Button>
                      </div>
                    ) : (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7"
                          disabled={switching === name}
                          onClick={() => handleSwitch(name)}
                        >
                          {switching === name ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            "Open"
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 w-7 p-0 text-[var(--color-destructive)]"
                          onClick={() => setConfirmDelete(name)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
