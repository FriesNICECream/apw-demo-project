import { redirect } from "next/navigation";
import { AuthCard } from "@/features/auth/auth-card";
import { LoginForm } from "@/features/auth/login-form";
import { currentUser } from "@/features/auth/session";

export const metadata = { title: "登录" };

export default async function LoginPage({ searchParams }: {
  searchParams: Promise<{ registered?: string | string[] }>;
}) {
  const session = await currentUser();
  if (session && session !== "unavailable") redirect("/");

  return (
    <AuthCard mode="login" registered={(await searchParams).registered === "1"}>
      <LoginForm />
    </AuthCard>
  );
}
