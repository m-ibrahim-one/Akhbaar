// What the page knows (the stories and sources from the server) and what the
// reader has chosen (tab, search, filters). The other files share this one object.

// Used for a story whose outlet hasn't loaded yet.
const UNKNOWN_OUTLET = { name: "", color: "#272727", region: "" };

export const state = {
  outletsById: {},          // outlet id -> outlet (name, colour, region)
  outletList: [],           // every outlet from /api/sources, news and cyber
  allStories: [],           // main news stories
  cyberStories: [],         // cyber stories
  storiesById: new Map(),   // story id -> news or cyber story, for the quick-read panel
  activeTab: "All",         // "All" (Top stories), Pakistan, World, Tech, Cyber or Community
  shownTab: "",             // the tab drawn last time
  searchText: "",
  cyberRegion: "Pakistan",
  cyberTag: "",             // "" means all threats
  hiddenOutlets: new Set(), // news outlets the reader has switched off
  lastFetched: null,        // when the server fetched the stories on screen
};

// The outlet a story came from (Dawn, BBC News, ...).
export function getOutlet(story) {
  return state.outletsById[story.source] || { ...UNKNOWN_OUTLET, name: story.source };
}

// true if the story contains the search words (or there is no search).
export function matchesSearch(story) {
  if (!state.searchText) return true;
  const text = story.title + " " + (story.summary || "");
  return text.toLowerCase().includes(state.searchText.toLowerCase());
}

// Rebuilds the id -> story lookup after new stories arrive.
export function indexStories() {
  const allStories = [...state.allStories, ...state.cyberStories];
  state.storiesById = new Map(allStories.map((story) => [story.id, story]));
}
