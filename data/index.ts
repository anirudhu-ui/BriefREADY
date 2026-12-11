import type { LexEntry, Pack } from "../lib/engine/types";
import lexiconJson from "./lexicon.json";
import website from "./packs/website.json";
import app from "./packs/app.json";
import branding from "./packs/branding.json";
import video from "./packs/video.json";
import content from "./packs/content.json";
import automation from "./packs/automation.json";
import generic from "./packs/generic.json";

export const LEXICON = lexiconJson as LexEntry[];
export const PACKS = [website, app, branding, video, content, automation, generic] as Pack[];
