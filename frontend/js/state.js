// What the page knows (the stories and sources from the server) and what the
// reader has chosen (tab, search, filters). The other files share this one object.

export const state = {
  sources: {},              // source id -> source (outlet name, colour, region)
  sourceList: [],           // every source from /api/sources, news and cyber
  allStories: [],           // main news stories
  cyberStories: [],         // cyber stories
  storiesById: new Map(),   // story id -> news or cyber story, for the quick-read panel
  activeTab: "All",         // "All" (Top stories), Pakistan, World, Tech, Cyber or Community
  shownTab: "",             // the tab drawn last time
  searchText: "",
  cyberRegion: "Pakistan",
  cyberTag: "",             // "" = all threats
  hiddenOutlets: new Set(), // news outlets the reader has switched off
  lastSeen: null,           // when the server fetched the stories on screen
};

// The outlet a story came from (a grey placeholder until the sources have loaded).
export const getOutlet = (s) => state.sources[s.source] || { name: s.source, color: "#272727", region: "" };

export const matchesSearch = (s) => !state.searchText || (s.title + " " + (s.summary || "")).toLowerCase().includes(state.searchText.toLowerCase());

// Rebuilds the id -> story lookup after new stories arrive.
export function indexStories() {
  state.storiesById = new Map([...state.allStories, ...state.cyberStories].map((s) => [s.id, s]));
}
