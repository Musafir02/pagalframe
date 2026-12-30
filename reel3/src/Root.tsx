import React from "react";
import { Composition } from "remotion";
import { WowSignalShort, WOW_FRAMES } from "./videos/wowsignal/WowSignal";

export const Root: React.FC = () => (
  <Composition
    id="WowSignalShort"
    component={WowSignalShort}
    durationInFrames={WOW_FRAMES}
    fps={30}
    width={1080}
    height={1920}
  />
);
