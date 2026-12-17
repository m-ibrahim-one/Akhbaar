// Every request to our server, in one place. The page never contacts the news
// sites directly (browsers block that: CORS), only our own /api routes.

// Sends one request and returns the server's JSON answer. If the server
// answers with an error status, its { error: "..." } message is thrown, so
// the page can show it to the reader.
async function request(path, method = "GET", data) {
  const options = { method };
  if (data) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(data);
  }
  let response;
  try {
    response = await fetch(path, options);
  } catch {
    throw new Error("Couldn't reach the server. Check your connection.");
  }
  const answer = await response.json().catch(() => ({})); // an empty answer is not JSON
  if (!response.ok) throw new Error(answer.error || `Request failed (${response.status}).`);
  return answer;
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
export function getPosts(onlyMine) {
  return request(onlyMine ? "/api/posts/mine" : "/api/posts");
}
export const createPost = (post) => request("/api/posts", "POST", post);
export const updatePost = (id, post) => request(`/api/posts/${id}`, "PUT", post);
export const deletePost = (id) => request(`/api/posts/${id}`, "DELETE");
