import { Suspense } from "react";
import { AuthProvider } from "@/components/layout/AuthProvider";
import { AppShell, ShellSkeleton } from "@/components/layout/AppShell";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider fallback={<ShellSkeleton />}>
      <Suspense fallback={<ShellSkeleton />}>
        <AppShell>{children}</AppShell>
      </Suspense>
    </AuthProvider>
  );
}
