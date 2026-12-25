const BROWSERS: [RegExp, string][] = [[/Edg/, "Edge"], [/OPR\//, "Opera"], [/SamsungBrowser/, "Samsung Internet"], [/Firefox|FxiOS/, "Firefox"], [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"]];
const SYSTEMS: [RegExp, string][] = [[/iPhone/, "iPhone"], [/iPad/, "iPad"], [/Android/, "Android"], [/Windows/, "Windows"], [/CrOS/, "Chromebook"], [/Mac OS X/, "Mac"], [/Linux/, "Linux"]];

/** How this browser shows up in the list of signed-in devices, such as "Chrome on Mac". */
export function deviceName(agent = navigator.userAgent): string {
  const nameIn = (list: [RegExp, string][]) => list.find(([pattern]) => pattern.test(agent))?.[1];
  return `${nameIn(BROWSERS) ?? "Browser"} on ${nameIn(SYSTEMS) ?? "a computer"}`;
}
