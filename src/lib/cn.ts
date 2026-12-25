import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const merge = extendTailwindMerge({ extend: { theme: { radius: ["card", "control", "chip"], shadow: ["float"] } } });

export const cn = (...classes: ClassValue[]) => merge(clsx(classes));
