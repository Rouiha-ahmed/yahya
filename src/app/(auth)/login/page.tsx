import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { LoginForm } from "@/components/auth/login-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { authOptions } from "@/server/auth/auth-options";

export const metadata: Metadata = {
  title: "Administration",
  robots: { index: false, follow: false },
};

export default async function LoginPage() {
  const session = await getServerSession(authOptions);
  if (session) redirect("/admin");

  return (
    <main className="bg-muted/50 flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md shadow-xl shadow-black/5">
        <CardHeader className="pb-4 text-center">
          <div className="bg-primary font-display text-primary-foreground mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl text-lg font-extrabold">
            A
          </div>
          <CardTitle className="font-display text-2xl">
            Espace administration
          </CardTitle>
          <CardDescription>
            Connectez-vous avec votre compte autorisé.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense
            fallback={
              <div className="bg-muted h-52 animate-pulse rounded-xl" />
            }
          >
            <LoginForm />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}
