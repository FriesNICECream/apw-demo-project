"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { login } from "./api";

const schema = z.object({
  username: z.string().trim().min(1, "请输入用户名"),
  password: z.string().min(1, "请输入密码"),
});

export function LoginForm() {
  const [visible, setVisible] = useState(false);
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
        <div>
          <Label htmlFor="username" className="mb-2.5">用户名</Label>
          <div className="relative">
            <UserRound aria-hidden="true" className="pointer-events-none absolute top-3.5 left-3.5 size-[18px] text-zinc-500" />
            <Input id="username" {...register("username")} placeholder="请输入用户名" autoComplete="username"
              autoCapitalize="none" spellCheck={false} required readOnly={isSubmitting}
              aria-invalid={!!errors.username} aria-describedby={errors.username && "username-error"}
              className="h-[46px] rounded-xl pl-10 focus-visible:ring-ring/15" />
          </div>
          {errors.username && (
            <p id="username-error" role="alert" className="mt-2 text-sm text-destructive">{errors.username.message}</p>
          )}
        </div>

        <div>
          <Label htmlFor="password" className="mb-2.5">密码</Label>
          <div className="relative">
            <LockKeyhole aria-hidden="true" className="pointer-events-none absolute top-3.5 left-3.5 size-[18px] text-zinc-500" />
            <Input id="password" type={visible ? "text" : "password"} {...register("password")}
              placeholder="请输入密码" autoComplete="current-password" required readOnly={isSubmitting}
              aria-invalid={!!errors.password} aria-describedby={errors.password && "password-error"}
              className="h-[46px] rounded-xl pr-12 pl-10 focus-visible:ring-ring/15" />
            <Button variant="ghost" size="icon" type="button" aria-label={visible ? "隐藏密码" : "显示密码"}
              onClick={() => setVisible(!visible)} className="absolute top-1 right-1 size-[38px] rounded-lg text-zinc-500">
              {visible ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
            </Button>
          </div>
          {errors.password && (
            <p id="password-error" role="alert" className="mt-2 text-sm text-destructive">{errors.password.message}</p>
          )}
        </div>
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
