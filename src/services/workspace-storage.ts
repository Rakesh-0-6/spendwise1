import { createDemoData } from "@/lib/demo-data";
import { validateImport } from "@/lib/finance";
import type { FinanceState } from "@/lib/finance-types";

export const WORKSPACE_STORAGE_KEY = "spendwise.workspace.v3";

export interface WorkspaceStorage {
  load: () => { state: FinanceState; error: boolean };
  save: (state: FinanceState) => boolean;
}

/**
 * Browser-only repository for the competition prototype. The interface keeps
 * persistence interchangeable with a future authenticated API adapter without
 * implying that cloud synchronisation exists today.
 */
export const localWorkspaceStorage: WorkspaceStorage = {
  load() {
    const freshWorkspace = () => {
      const demo = createDemoData();
      return { ...demo, preferences: { ...demo.preferences, onboarded: false } };
    };
    try {
      const saved = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
      if (!saved) return { state: freshWorkspace(), error: false };
      const parsed: unknown = JSON.parse(saved);
      if (!validateImport(parsed)) return { state: freshWorkspace(), error: true };
      const defaults = createDemoData();
      const migrated: FinanceState = {
        ...parsed,
        customExpenseCategories: parsed.customExpenseCategories ?? [],
        customIncomeCategories: parsed.customIncomeCategories ?? [],
        readNotifications: parsed.readNotifications ?? [],
        preferences: { ...defaults.preferences, ...parsed.preferences },
      };
      return { state: migrated, error: false };
    } catch {
      return { state: freshWorkspace(), error: true };
    }
  },
  save(state) {
    try {
      window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  },
};
