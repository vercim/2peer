import { createContext, useContext } from "react";
import { defaults } from "../../shared/settings";
export const SettingsContext = createContext(defaults);
export const useSettings = () => useContext(SettingsContext);
