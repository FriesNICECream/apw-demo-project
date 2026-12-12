const unavailable = "暂时无法连接服务，请稍后重试";

async function submit(action: "login" | "logout", body?: string) {
  try {
    const response = await fetch("/api/v1/auth/" + action, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });

    if (action === "logout" && (response.status === 204 || response.status === 401)) {
      return null;
    }
    if (action === "login" && response.status === 200) return null;
    if (response.status >= 500) return unavailable;
    const error = await response.json();
    return typeof error.message === "string" && error.message ? error.message : unavailable;
  } catch {
    return unavailable;
  }
}

export function login(credentials: { username: string; password: string }) {
  return submit("login", JSON.stringify(credentials));
}

export function logout() {
  return submit("logout");
}
