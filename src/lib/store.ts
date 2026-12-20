import { create } from "zustand";

export type Chamber = "" | "HOUSE" | "SENATE";

type FiltersState = {
  chamber: Chamber;        // "" = Both
  party: string;           // e.g. "Democrat", "Republican", "Independent"
  state: string;           // e.g. "WA"
  electionCycle: "all" | "in" | "out"; // "all" = both selected, "in" = 2026 only, "out" = not 2026
  search: string;          // free-text member search
  categories: Set<string>; // selected category names
  viewMode: "summary" | "all" | "category" | "map" | "tracker" | "find"; // "summary" = category grades only, "all" = all bills, "category" = filtered by category, "map" = map view, "tracker" = legislation tracker, "find" = find lawmaker view
  myLawmakers: string[];   // array of full names from address search
  billColumn: string;      // column name for bill search
  navVisible: boolean;     // whether bottom nav should be visible
  filtersCollapsed: boolean; // filter panel hidden; toggled from the header bar

  set: (
    patch: Partial<Omit<FiltersState, "set" | "toggleCategory" | "clearCategories" | "setMyLawmakers" | "setNavVisible">>
  ) => void;

  toggleCategory: (c: string) => void;
  clearCategories: () => void;
  setMyLawmakers: (names: string[]) => void;
  setNavVisible: (visible: boolean) => void;
};

// Helper to get initial viewMode based on URL query params or localStorage
// Returns consistent value for SSR to avoid hydration mismatch
function getInitialViewMode(): "summary" | "all" | "category" | "map" | "tracker" | "find" {
  // Always return "find" initially to match server render
  // The actual logic will be applied via useEffect in the component
  return "find";
}

export const useFilters = create<FiltersState>((set) => ({
  chamber: "",
  party: "",
  state: "",
  electionCycle: "all",
  search: "",
  categories: new Set<string>(),
  viewMode: getInitialViewMode(),
  myLawmakers: [],
  billColumn: "",
  navVisible: true,
  // Collapsed by default on phones (< 768px), open on larger screens
  filtersCollapsed: typeof window !== "undefined" ? window.innerWidth < 768 : false,

  set: (patch) =>
    set((prev) => ({
      ...prev,
      ...patch,
      // tiny normalizations
      party: typeof patch.party === "string" ? patch.party.trim() : prev.party,
      state:
        typeof patch.state === "string"
          ? patch.state.trim().toUpperCase()
          : prev.state,
      search: typeof patch.search === "string" ? patch.search : prev.search,
    })),

  toggleCategory: (c) =>
    set((prev) => {
      const next = new Set(prev.categories);
      if (next.has(c)) next.delete(c);
      else next.add(c);
      return { ...prev, categories: next };
    }),

  clearCategories: () => set((prev) => ({ ...prev, categories: new Set() })),

  setMyLawmakers: (names) => set((prev) => ({ ...prev, myLawmakers: names })),

  setNavVisible: (visible) => set((prev) => ({ ...prev, navVisible: visible })),
}));

// Re-export for convenience
export const useFiltersStore = useFilters;