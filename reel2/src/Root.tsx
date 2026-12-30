import React from "react";
import { Composition } from "remotion";
import { MaryCelesteShort, MARY_FRAMES } from "./videos/maryceleste/MaryCeleste";

export const Root: React.FC = () => (
  <Composition
    id="MaryCelesteShort"
    component={MaryCelesteShort}
    durationInFrames={MARY_FRAMES}
    fps={30}
    width={1080}
    height={1920}
  />
);
