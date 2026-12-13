"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CredentialField } from "./credential-field";
import { registerUser } from "./api";

const schema = z.object({
  username: z.string().trim().min(1, "请输入用户名")
    .refine(value => Array.from(value).length <= 64, "用户名不能超过 64 个字符")
    .regex(/^[^\x00-\x1f\x7f]*$/, "用户名不能包含控制字符"),
  password: z.string().min(1, "请输入密码")
    .refine(value => value.trim().length > 0, "密码不能全为空白")
    .refine(value => {
      const length = Array.from(value).length;
      return length >= 8 && length <= 1024;
    }, "密码长度应为 8–1024 个字符"),
  confirmation: z.string().min(1, "请再次输入密码"),
}).refine(data => data.password === data.confirmation, {
  path: ["confirmation"],
  message: "两次输入的密码不一致",
});

export function RegisterForm() {
  const { register, handleSubmit, setError, formState: { errors, isSubmitting, isSubmitSuccessful } } =
    useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });
  const pending = isSubmitting || isSubmitSuccessful;

  const onSubmit = handleSubmit(async ({ username, password }) => {
    const message = await registerUser({ username, password });
    if (message) setError("root", { message });
    else window.location.replace("/login?registered=1");
  });

  return (
    <form method="post" noValidate onSubmit={onSubmit} aria-busy={pending}>
      <div className="space-y-5">
        <CredentialField field={register("username")} label="用户名" placeholder="请输入用户名"
          autoComplete="username" pending={pending} error={errors.username?.message} />
        <CredentialField field={register("password", { deps: "confirmation" })} label="密码"
          placeholder="8–1024 个字符，不能全为空白" autoComplete="new-password"
          pending={pending} error={errors.password?.message} />
        <CredentialField field={register("confirmation")} label="确认密码" placeholder="请再次输入密码"
          autoComplete="new-password" pending={pending} error={errors.confirmation?.message} />
      </div>
      {errors.root && (
        <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-3 py-2.5 text-sm text-destructive">{errors.root.message}</p>
      )}
      <Button type="submit" disabled={pending} className="mt-7 h-[46px] w-full rounded-xl text-[15px] shadow-sm">
        {pending
          ? <><LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />注册中…</>
          : <>注册<ArrowRight aria-hidden="true" className="size-[17px]" /></>}
      </Button>
    </form>
  );
}
