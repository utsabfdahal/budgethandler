import { useState } from "react";
import { Toaster } from "sonner";
import { AppShell, type AppPage } from "@/components/layout/AppShell";
import { Dashboard } from "@/components/Dashboard";
import { Ledger } from "@/components/Ledger";
import { ProfitLoss } from "@/components/ProfitLoss";
import { Settings } from "@/components/Settings";
import { ProjectPicker } from "@/components/ProjectPicker";

function App() {
  const [page, setPage] = useState<AppPage>("dashboard");
  const [projectName, setProjectName] = useState<string | null>(null);

  return (
    <>
      {projectName ? (
        <AppShell currentPage={page} onNavigate={setPage} projectName={projectName} onSwitchProject={() => setProjectName(null)}>
          {page === "dashboard" && <Dashboard />}
          {page === "ledger" && <Ledger />}
          {page === "pnl" && <ProfitLoss />}
          {page === "settings" && <Settings />}
        </AppShell>
      ) : (
        <ProjectPicker onProjectReady={(name) => setProjectName(name)} />
      )}
      <Toaster
        position="bottom-right"
        richColors
        toastOptions={{
          style: {
            background: "var(--color-card)",
            color: "var(--color-card-foreground)",
            border: "1px solid var(--color-border)",
          },
        }}
      />
    </>
  );
}

export default App;
