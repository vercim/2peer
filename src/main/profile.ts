import { app } from "electron";
import { randomInt } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import {
  validId,
  normalize,
  type Profile,
  type Settings,
} from "../shared/settings";

function read(name: string) {
  try {
    return (
      JSON.parse(readFileSync(join(app.getPath("userData"), name), "utf8")) ??
      {}
    );
  } catch {
    return {};
  }
}
function save<T>(name: string, data: T) {
  mkdirSync(app.getPath("userData"), { recursive: true });
  writeFileSync(
    join(app.getPath("userData"), name),
    JSON.stringify(data, null, 2),
  );
  return data;
}
export function profile(regenerate = false): Profile {
  const { id, lastCalledId } = read("profile.json");
  const last = validId(lastCalledId) ? lastCalledId : "";
  if (!regenerate && validId(id)) return { id, lastCalledId: last };
  return save("profile.json", {
    id: Array.from({ length: 12 }, () => randomInt(36).toString(36))
      .join("")
      .toUpperCase(),
    lastCalledId: last,
  });
}
export function remember(id: string) {
  if (validId(id)) save("profile.json", { ...profile(), lastCalledId: id });
}
export const settings = () => normalize(read("settings.json"));
export const persist = (value: Settings) =>
  save("settings.json", normalize(value));
