import { cookies } from "next/headers";
import { z } from "zod";

const user = z.object({ id: z.string(), username: z.string() });

export async function currentUser() {
  const session = (await cookies()).get("apw_demo_session");
  if (!session?.value) return null;

  try {
    const response = await fetch(process.env.API_ORIGIN + "/api/v1/auth/me", {
      headers: { Cookie: "apw_demo_session=" + encodeURIComponent(session.value) },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    if (response.status === 401) return null;
    if (!response.ok) return "unavailable";
    return user.parse(await response.json());
  } catch {
    return "unavailable";
  }
}
