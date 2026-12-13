export type Location = {
  scope: string;
  project: string | null;
  agent: string;
  path: string;
  canonical: string;
  linked: boolean;
  state: string;
  version?: string;
  cached?: boolean;
  control?: {
    supported: boolean;
    agent?: string;
    enabled?: boolean;
    setting?: string;
    file?: string;
    note?: string;
    reason?: string;
  };
};
export type Skill = {
  id: string;
  name: string;
  description: string;
  pack: string;
  source: string | null;
  content: string;
  locations: Location[];
};
export type Inventory = {
  skills: Skill[];
  warnings: { path: string; message: string }[];
  scannedAt: string;
  home: string;
  roots: string[];
  projects: string[];
  depth: number;
  agents: string[];
  stats: { skills: number; packs: number; installations: number };
};
declare global {
  interface Window {
    SKILL_ATLAS_SNAPSHOT?: Inventory;
  }
}
