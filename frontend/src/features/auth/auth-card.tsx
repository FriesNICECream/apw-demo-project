import { Layers } from "lucide-react";
import Link from "next/link";

type Props = {
  mode: "register" | "login";
  registered?: boolean;
  children: React.ReactNode;
};

export function AuthCard({ mode, registered, children }: Props) {
  const signingUp = mode === "register";

  return (
    <main className="surface w-full max-w-[420px] rounded-[26px] border border-black/[.07] px-6 py-9 sm:p-10">
      <header className="mb-8 text-center">
        <div className="mx-auto mb-5 grid size-13 place-items-center rounded-2xl bg-linear-to-b from-zinc-700 to-zinc-950 text-white shadow-md">
          <Layers aria-hidden="true" className="size-7" strokeWidth={1.6} />
        </div>
        <h1 className="text-[26px] font-semibold tracking-wide">{signingUp ? "创建账号" : "欢迎回来"}</h1>
        {registered ? (
          <p role="status" className="mt-1.5 text-sm text-emerald-700">注册成功，请登录</p>
        ) : (
          <p className="mt-1.5 text-sm text-zinc-500">
            {signingUp ? "设置用户名和密码，注册后即可登录" : "请输入用户名和密码登录"}
          </p>
        )}
      </header>
      {children}
      <p className="mt-6 text-center text-sm text-zinc-500">
        {signingUp ? "已有账号？" : "还没有账号？"}
        <Link href={signingUp ? "/login" : "/register"}
          className="ml-1 font-medium text-foreground underline-offset-4 hover:underline">
          {signingUp ? "立即登录" : "立即注册"}
        </Link>
      </p>
    </main>
  );
}
