import { Layers } from "lucide-react";
import { redirect } from "next/navigation";
import { LoginForm } from "@/features/auth/login-form";
import { currentUser } from "@/features/auth/session";

export const metadata = { title: "登录" };

export default async function LoginPage() {
  const session = await currentUser();
  if (session && session !== "unavailable") redirect("/");

  return (
    <main className="surface w-full max-w-[420px] rounded-[26px] border border-black/[.07] px-6 py-9 sm:p-10">
      <header className="mb-8 text-center">
        <div className="mx-auto mb-5 grid size-13 place-items-center rounded-2xl bg-linear-to-b from-zinc-700 to-zinc-950 text-white shadow-md">
          <Layers aria-hidden="true" className="size-7" strokeWidth={1.6} />
        </div>
        <h1 className="text-[26px] font-semibold tracking-wide">欢迎回来</h1>
        <p className="mt-1.5 text-sm text-zinc-500">请输入用户名和密码登录</p>
      </header>
      <LoginForm />
    </main>
  );
}
