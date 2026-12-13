import { useState } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { Eye, EyeOff, LockKeyhole, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = {
  field: UseFormRegisterReturn;
  label: string;
  placeholder: string;
  autoComplete: "username" | "current-password" | "new-password";
  pending: boolean;
  error?: string;
};

export function CredentialField({ field, label, placeholder, autoComplete, pending, error }: Props) {
  const [visible, setVisible] = useState(false);
  const secret = autoComplete !== "username";
  const Icon = secret ? LockKeyhole : UserRound;
  const id = field.name;

  return (
    <div>
      <Label htmlFor={id} className="mb-2.5">{label}</Label>
      <div className="relative">
        <Icon aria-hidden="true" className="pointer-events-none absolute top-3.5 left-3.5 size-[18px] text-zinc-500" />
        <Input id={id} {...field} type={secret && !visible ? "password" : "text"}
          placeholder={placeholder} autoComplete={autoComplete} autoCapitalize="none" spellCheck={false}
          required readOnly={pending} aria-invalid={!!error} aria-describedby={error ? id + "-error" : undefined}
          className={"h-[46px] rounded-xl pl-10 focus-visible:ring-ring/15" + (secret ? " pr-12" : "")} />
        {secret && (
          <Button variant="ghost" size="icon" type="button" aria-label={(visible ? "隐藏" : "显示") + label}
            onClick={() => setVisible(!visible)} className="absolute top-1 right-1 size-[38px] rounded-lg text-zinc-500">
            {visible ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </Button>
        )}
      </div>
      {error && (
        <p id={id + "-error"} role="alert" className="mt-2 text-sm text-destructive">{error}</p>
      )}
    </div>
  );
}
