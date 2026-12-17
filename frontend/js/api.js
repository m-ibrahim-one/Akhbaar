// Every request to our server, in one place. The page never contacts the news
// sites directly (browsers block that: CORS), only our own /api routes.

// Sends one request. If the server answers with an error status, its
// { error: "..." } message is thrown so the page can show it.
async function request(path, method = "GET", data) {
  let res;
  try {
    res = await fetch(path, {
      method,
      headers: data ? { "Content-Type": "application/json" } : {},
      body: data ? JSON.stringify(data) : undefined,
    });
  } catch {
    throw new Error("Couldn't reach the server. Check your connection.");
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || `Request failed (${res.status}).`);
  return json;
}

// ---- news ----
export const getNews = () => request("/api/news");
export const getCyber = () => request("/api/cyber");
export const getSources = () => request("/api/sources");

// ---- accounts ----
export const getCurrentUser = () => request("/api/auth/me");
export const logIn = (details) => request("/api/auth/login", "POST", details);
export const signUp = (details) => request("/api/auth/signup", "POST", details);
export const logOut = () => request("/api/auth/logout", "POST");

// ---- Community posts ----
export const getPosts = (onlyMine) => request(onlyMine ? "/api/posts/mine" : "/api/posts");
export const createPost = (post) => request("/api/posts", "POST", post);
export const updatePost = (id, post) => request(`/api/posts/${id}`, "PUT", post);
export const deletePost = (id) => request(`/api/posts/${id}`, "DELETE");
