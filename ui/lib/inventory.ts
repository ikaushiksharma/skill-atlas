import type { Inventory, Skill } from "../types";
export type Filters = {
  query: string;
  pack: string;
  scope: string;
  agent: string;
  state: string;
};
export const unique = <T>(values: T[]) => [...new Set(values)];
export function filterSkills(skills: Skill[], filters: Filters) {
  const query = filters.query.trim().toLocaleLowerCase();
  return skills.filter(
    (s) =>
      (!filters.pack || s.pack === filters.pack) &&
      (!query ||
        [s.name, s.description, s.pack, ...s.locations.map((l) => l.path)]
          .join(" ")
          .toLocaleLowerCase()
          .includes(query)) &&
      s.locations.some(
        (l) =>
          (!filters.scope || l.scope === filters.scope) &&
          (!filters.agent || l.agent === filters.agent) &&
          (!filters.state || l.state === filters.state),
      ),
  );
}
export function downloadInventory(data: Inventory, skills: Skill[]) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify({ ...data, skills }, null, 2)], {
      type: "application/json",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "skill-atlas.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function shortPath(p: string, home: string) {
  return p.startsWith(home + "/") ? "~" + p.slice(home.length) : p;
}
