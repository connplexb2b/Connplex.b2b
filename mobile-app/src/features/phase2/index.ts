import { APP_MODULES, ModuleDefinition } from '../../config/modules';

/**
 * Phase 2+ Backup Registry
 * All post-Phase-1 modules are preserved here and gated by APP_MODULES[key].enabled.
 * To activate any module in Phase 2, set `enabled: true` in src/config/modules.ts
 * and mount its screen component in App.tsx.
 */
export const PHASE_2_BACKUP_MODULES: ModuleDefinition[] = Object.values(APP_MODULES).filter(
  (m) => m.phase === 2
);

export interface Phase2PlaceholderProps {
  moduleKey: string;
  cinemaName: string;
}

export function getPhase2ModuleSpec(moduleKey: string): ModuleDefinition | undefined {
  return PHASE_2_BACKUP_MODULES.find((m) => m.key === moduleKey);
}
