import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
// three.js / WebGL in headless Chromium
Config.setChromiumOpenGlRenderer("swangle");
