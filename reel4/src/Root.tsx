import React from "react";
import { Composition } from "remotion";
import { HarrisonOkeneShort, HARRISON_FRAMES } from "./videos/harrisonokene/HarrisonOkene";

export const Root: React.FC = () => (
  <Composition
    id="HarrisonOkeneShort"
    component={HarrisonOkeneShort}
    durationInFrames={HARRISON_FRAMES}
    fps={30}
    width={1080}
    height={1920}
  />
);
