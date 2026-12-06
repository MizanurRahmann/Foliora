import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

import { toAppError, type AppError } from "../../api/error";
import { getSettings, setSetting, type SettingKey, type Settings } from "../../api/settings";
import { applyTheme } from "./theme";

// Used until the stored settings have loaded; the same as the backend's defaults.
export const DEFAULT_SETTINGS: Settings = {
  theme: "light",
  defaultBookSize: "B5",
  defaultOrientation: "VERTICAL",
  defaultStorageMode: "COPY",
};

interface SettingsValue {
  settings: Settings;
  // Resolves to the error, or null when the setting was saved.
  update: (key: SettingKey, value: string) => Promise<AppError | null>;
  // Reads the settings again, as after restoring a backup.
  reload: () => Promise<void>;
}

const SettingsContext = createContext<SettingsValue>({
  settings: DEFAULT_SETTINGS,
  update: async () => null,
  reload: async () => undefined,
});

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);

  const reload = useCallback(async () => {
    try {
      setSettings(await getSettings());
    } catch {
      // The defaults stay in place; the app still works.
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => applyTheme(settings.theme), [settings.theme]);

  const update = useCallback(async (key: SettingKey, value: string) => {
    try {
      setSettings(await setSetting(key, value));
      return null;
    } catch (err) {
      return toAppError(err);
    }
  }, []);

  return <SettingsContext.Provider value={{ settings, update, reload }}>{children}</SettingsContext.Provider>;
}

export const useSettings = () => useContext(SettingsContext);
