import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

export interface ProjectData {
  projects: string[];
  currentProject: string | null;
  loading: boolean;
  error: string | null;
  createProject: (name: string) => Promise<void>;
  switchProject: (name: string) => Promise<void>;
  deleteProject: (name: string) => Promise<void>;
  refresh: () => void;
}

export function useProjects(): ProjectData {
  const [projects, setProjects] = useState<string[]>([]);
  const [currentProject, setCurrentProject] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, current] = await Promise.all([
        invoke<string[]>("list_projects"),
        invoke<string | null>("get_current_project"),
      ]);
      setProjects(list);
      setCurrentProject(current);
    } catch (err) {
      setError(typeof err === "string" ? err : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const createProject = useCallback(
    async (name: string) => {
      await invoke<void>("create_project", { name });
      await fetchAll();
    },
    [fetchAll]
  );

  const switchProject = useCallback(
    async (name: string) => {
      await invoke<void>("switch_project", { name });
      await fetchAll();
    },
    [fetchAll]
  );

  const deleteProject = useCallback(
    async (name: string) => {
      await invoke<void>("delete_project", { name });
      await fetchAll();
    },
    [fetchAll]
  );

  return {
    projects,
    currentProject,
    loading,
    error,
    createProject,
    switchProject,
    deleteProject,
    refresh: fetchAll,
  };
}
