import { WifiOff } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-xl items-center px-3 sm:px-4">
      <Card className="w-full">
        <CardHeader>
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-md bg-secondary text-secondary-foreground">
            <WifiOff className="h-6 w-6" />
          </div>
          <CardTitle>Hors ligne</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Les changements seront synchronisés plus tard.
        </CardContent>
      </Card>
    </main>
  );
}
