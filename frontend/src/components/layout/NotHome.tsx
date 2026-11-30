import { WifiOff } from "lucide-react";
import { LogoMark } from "./Logo";
import { IconCircle } from "@/components/ui/IconCircle";

/** What a device sees when it is not on the home Wi-Fi (or the computer has left home). */
export function NotHome() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-md animate-rise rounded-[32px] bg-surface p-8 text-center shadow-pop sm:p-10">
        <div className="flex justify-center">
          <LogoMark size="lg" />
        </div>
        <div className="mt-6 flex justify-center">
          <IconCircle icon={WifiOff} size="2xl" tone="warning" />
        </div>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-ink">Home Wi-Fi only</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          MovieNest opens on devices connected to the home Wi-Fi, while the computer it runs on is at home too. Join the home network and try again.
        </p>
      </div>
    </main>
  );
}
