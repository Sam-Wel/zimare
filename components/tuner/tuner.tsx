"use client";

import { Card, CardContent } from "@/components/ui/card";
import { useTuner } from "@/hooks/use-tuner";
import { TuningGauge } from "./tuning-gauge";

export function Tuner() {
  const { noteNameRef, noteFreqRef, centsRef, needleRef } = useTuner();

  return (
    <Card className="mx-auto max-w-md border-border bg-card">
      <CardContent className="flex flex-col items-center gap-4 py-6">
        <div className="text-center">
          <div
            ref={noteNameRef}
            className="font-heading text-6xl font-bold leading-none text-primary transition-colors duration-150"
          >
            --
          </div>
          <div ref={noteFreqRef} className="mt-2 text-sm text-muted-foreground">
            0.0 Hz
          </div>
        </div>

        <TuningGauge needleRef={needleRef} className="gap-4" />

        <div ref={centsRef} className="text-lg font-semibold text-primary transition-colors duration-150">
          0 cents
        </div>
      </CardContent>
    </Card>
  );
}
