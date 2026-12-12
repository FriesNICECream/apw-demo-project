"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { logout } from "./api";

export function LogoutButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogout() {
    setPending(true);
    setError(null);
    const message = await logout();
    if (message) {
      setPending(false);
      setError(message);
    } else {
      window.location.replace("/login");
    }
  }

  return (
    <div className="relative">
      <Button variant="outline" disabled={pending} onClick={handleLogout} className="rounded-xl border-input">
        <LogOut aria-hidden="true" />{pending ? "退出中…" : "退出登录"}
      </Button>
      {error && <p role="alert" className="absolute right-0 mt-2 w-max max-w-[85vw] text-sm text-destructive">{error}</p>}
    </div>
  );
}
