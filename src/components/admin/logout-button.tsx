"use client";

import { LogOut } from "lucide-react";
import { signOut } from "next-auth/react";

export function LogoutButton() {
  return (
    <button
      type="button"
      onClick={() => signOut({ callbackUrl: "/login" })}
      className="bg-background hover:bg-muted inline-flex size-10 items-center justify-center rounded-xl border"
      aria-label="Se déconnecter"
    >
      <LogOut className="size-4" />
    </button>
  );
}
