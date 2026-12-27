import { contextBridge, ipcRenderer as ipc } from "electron";
import type { Source, Settings, Profile } from "../shared/settings";
function listen<T>(channel: string, callback: (value: T) => void) {
  const listener = (_: Electron.IpcRendererEvent, value: T) => callback(value);
  ipc.on(channel, listener);
  return () => {
    ipc.removeListener(channel, listener);
  };
}
const api = {
  platform: process.platform,
  getProfile: (): Promise<Profile> => ipc.invoke("profile:get"),
  regenerateProfile: (): Promise<Profile | null> => ipc.invoke("profile:regen"),
  getSources: (): Promise<Source[]> => ipc.invoke("sources:get"),
  setPendingSource: (id: string) => ipc.invoke("sources:set-pending", id),
  minimizeWindow: () => ipc.invoke("window:minimize"),
  closeWindow: () => ipc.invoke("window:close"),
  showNotification: (id: string) => ipc.invoke("app:notify", id),
  setLastCalledId: (id: string) => ipc.invoke("profile:set-last-called", id),
  setCallActive: (active: boolean) => ipc.invoke("app:set-call-active", active),
  onSetRemoteId: (cb: (id: string) => void) => listen("set-remote-id", cb),
  onProfileUpdated: (cb: (p: Profile) => void) => listen("profile-updated", cb),
  getSettings: (): Promise<Settings> => ipc.invoke("settings:get"),
  saveSettings: (value: Settings): Promise<Settings> =>
    ipc.invoke("settings:set", value),
};
contextBridge.exposeInMainWorld("electronAPI", api);
declare global {
  interface Window {
    electronAPI: typeof api;
  }
}
