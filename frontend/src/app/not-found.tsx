"use client";

import { Clapperboard } from "lucide-react";
import { ErrorScreen } from "@/components/ui/ErrorScreen";

export default function NotFound() {
  return (
    <ErrorScreen
      code="404"
      icon={Clapperboard}
      title="This scene was cut"
      message="The page you asked for isn't here. Check the address, or head back to see what's on."
    />
  );
}
