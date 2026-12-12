import { Sunrise } from "lucide-react";
import { redirect } from "next/navigation";
import { LogoutButton } from "@/features/auth/logout-button";
import { currentUser } from "@/features/auth/session";

export default async function HomePage() {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user === "unavailable") {
    return (
      <main className="text-center">
        <h1 className="mb-5 text-lg font-semibold">暂时无法连接服务，请稍后重试</h1>
        <a href="/" className="underline underline-offset-4">重新加载</a>
      </main>
    );
  }
  return (
    <>
      <header className="absolute inset-x-0 top-0 flex items-center justify-end gap-4 px-5 py-5 sm:px-10 sm:py-7">
        <span className="truncate text-sm font-medium">{user.username}</span>
        <LogoutButton />
      </header>
      <main className="py-20 text-center">
        <Sunrise aria-hidden="true" className="mx-auto mb-6 size-14" strokeWidth={1.25} />
        <h1 className="text-4xl font-semibold tracking-wide sm:text-5xl">敬请期待</h1>
        <p className="mt-5 text-zinc-500">更多功能正在开发中</p>
      </main>
    </>
  );
}
