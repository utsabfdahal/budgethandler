import { useCallback, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Download,
  Upload,
  Save,
  FolderOpen,
  FileSpreadsheet,
  Loader2,
} from "lucide-react";

function downloadBlob(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function DataManager() {
  const importRef = useRef<HTMLInputElement>(null);
  const loadProjectRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const [saving, setSaving] = useState(false);

  // ── Export Transactions CSV ──
  const exportCsv = useCallback(async () => {
    try {
      const csv = await invoke<string>("export_transactions_csv", {
        startDate: null,
        endDate: null,
      });
      const today = new Date().toISOString().slice(0, 10);
      downloadBlob(csv, `transactions_${today}.csv`, "text/csv");
      toast.success("Transactions exported as CSV");
    } catch (err) {
      toast.error(typeof err === "string" ? err : String(err));
    }
  }, []);

  // ── Import CSV ──
  const handleImportFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      setImporting(true);
      try {
        const text = await file.text();
        const count = await invoke<number>("import_transactions_csv", {
          csvText: text,
        });
        toast.success(`Imported ${count} transaction${count !== 1 ? "s" : ""}`);
      } catch (err) {
        toast.error(typeof err === "string" ? err : String(err));
      } finally {
        setImporting(false);
        if (importRef.current) importRef.current.value = "";
      }
    },
    []
  );

  // ── Save Project (downloadable copy) ──
  const saveProjectDownload = useCallback(async () => {
    setSaving(true);
    try {
      // Save to a temp location first, then read
      const downloads =
        (await invoke<string>("get_db_path")).replace(/[^/\\]+$/, "") +
        "budget_export.db";
      await invoke<void>("save_project", { destination: downloads });
      toast.success(`Project saved to:\n${downloads}`);
    } catch (err) {
      toast.error(typeof err === "string" ? err : String(err));
    } finally {
      setSaving(false);
    }
  }, []);

  // ── Load Project (merge from .db file) ──
  const handleLoadProject = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      setImporting(true);
      try {
        // In Tauri, the File object has a .path property with the real filesystem path
        const filePath = (file as any).path;
        if (filePath) {
          const result = await invoke<string>("load_project", {
            source: filePath,
          });
          toast.success(result);
        } else {
          toast.info(
            "To load a project, place the .db file in your app data folder and restart the app."
          );
        }
      } catch (err) {
        toast.error(typeof err === "string" ? err : String(err));
      } finally {
        setImporting(false);
        if (loadProjectRef.current) loadProjectRef.current.value = "";
      }
    },
    []
  );

  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--color-muted-foreground)]">
        Export, import, and backup your financial data.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        {/* Export CSV */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Download className="h-4 w-4" />
              Export Transactions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-xs text-[var(--color-muted-foreground)]">
              Download all transactions as a CSV file.
            </p>
            <Button size="sm" onClick={exportCsv} className="w-full">
              <FileSpreadsheet className="mr-2 h-4 w-4" />
              Export CSV
            </Button>
          </CardContent>
        </Card>

        {/* Import CSV */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Upload className="h-4 w-4" />
              Import Transactions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-xs text-[var(--color-muted-foreground)]">
              Import from a CSV file (Date, Type, Category, Amount, Description,
              Notes).
            </p>
            <input
              type="file"
              accept=".csv"
              ref={importRef}
              className="hidden"
              onChange={handleImportFile}
            />
            <Button
              size="sm"
              variant="outline"
              className="w-full"
              disabled={importing}
              onClick={() => importRef.current?.click()}
            >
              {importing ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Upload className="mr-2 h-4 w-4" />
              )}
              {importing ? "Importing…" : "Choose CSV File"}
            </Button>
          </CardContent>
        </Card>

        {/* Save Project */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Save className="h-4 w-4" />
              Save Project Backup
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-xs text-[var(--color-muted-foreground)]">
              Save a copy of the entire database as a portable .db file.
            </p>
            <Button
              size="sm"
              variant="outline"
              className="w-full"
              disabled={saving}
              onClick={saveProjectDownload}
            >
              {saving ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-2 h-4 w-4" />
              )}
              {saving ? "Saving…" : "Save Backup"}
            </Button>
          </CardContent>
        </Card>

        {/* Load Project */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <FolderOpen className="h-4 w-4" />
              Load Project
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-xs text-[var(--color-muted-foreground)]">
              Merge data from another BudgetHandler .db file.
            </p>
            <input
              type="file"
              accept=".db"
              ref={loadProjectRef}
              className="hidden"
              onChange={handleLoadProject}
            />
            <Button
              size="sm"
              variant="outline"
              className="w-full"
              disabled={importing}
              onClick={() => loadProjectRef.current?.click()}
            >
              {importing ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <FolderOpen className="mr-2 h-4 w-4" />
              )}
              {importing ? "Loading…" : "Choose .db File"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
