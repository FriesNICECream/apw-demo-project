"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CredentialField } from "./credential-field";
import { login } from "./api";

const schema = z.object({
  username: z.string().trim().min(1, "请输入用户名"),
  password: z.string().min(1, "请输入密码"),
});

export function LoginForm() {
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } =
    useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async (data) => {
    const message = await login(data);
    if (message) setError("root", { message });
    else window.location.replace("/");
  });

  return (
    <form method="post" noValidate onSubmit={onSubmit} aria-busy={isSubmitting}>
      <div className="space-y-5">
        <CredentialField field={register("username")} label="用户名" placeholder="请输入用户名"
          autoComplete="username" pending={isSubmitting} error={errors.username?.message} />
        <CredentialField field={register("password")} label="密码" placeholder="请输入密码"
          autoComplete="current-password" pending={isSubmitting} error={errors.password?.message} />
      </div>
      {errors.root && (
        <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-3 py-2.5 text-sm text-destructive">{errors.root.message}</p>
      )}
      <Button type="submit" disabled={isSubmitting} className="mt-7 h-[46px] w-full rounded-xl text-[15px] shadow-sm">
        {isSubmitting
          ? <><LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />登录中…</>
          : <>登录<ArrowRight aria-hidden="true" className="size-[17px]" /></>}
      </Button>
    </form>
  );
}
