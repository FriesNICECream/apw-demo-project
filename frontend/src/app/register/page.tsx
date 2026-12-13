import { redirect } from "next/navigation";
import { AuthCard } from "@/features/auth/auth-card";
import { RegisterForm } from "@/features/auth/register-form";
import { currentUser } from "@/features/auth/session";

export const metadata = { title: "注册" };

export default async function RegisterPage() {
  const session = await currentUser();
  if (session === "unavailable") {
    return (
      <AuthCard mode="register">
        <div className="text-center text-sm">
          <p role="alert" className="mb-3 text-destructive">暂时无法连接服务，请稍后重试</p>
          <a href="/register" className="underline underline-offset-4">重新加载</a>
        </div>
      </AuthCard>
    );
  }
  if (session) redirect("/");

  return (
    <AuthCard mode="register">
      <RegisterForm />
    </AuthCard>
  );
}
