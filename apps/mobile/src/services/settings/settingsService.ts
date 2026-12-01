export type EngineMode = 'hybrid' | 'rules' | 'ml';

export interface AppSettings {
  engineMode: EngineMode;
  autoRedact: boolean;
}

const DEFAULT_SETTINGS: AppSettings = {
  engineMode: 'hybrid',
  autoRedact: true,
};

const STORAGE_KEY = 'devtrace_app_settings_v1';

class SettingsServiceImpl {
  private current: AppSettings = { ...DEFAULT_SETTINGS };
  private initialized = false;

  private loadFromStorage(): void {
    if (this.initialized) return;
    this.initialized = true;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          this.current = {
            engineMode:
              parsed.engineMode === 'rules' || parsed.engineMode === 'ml' || parsed.engineMode === 'hybrid'
                ? parsed.engineMode
                : DEFAULT_SETTINGS.engineMode,
            autoRedact:
              typeof parsed.autoRedact === 'boolean' ? parsed.autoRedact : DEFAULT_SETTINGS.autoRedact,
          };
        }
      }
    } catch {
      // Ignore storage errors and keep defaults
    }
  }

  public getSettings(): AppSettings {
    this.loadFromStorage();
    return { ...this.current };
  }

  public updateSettings(partial: Partial<AppSettings>): AppSettings {
    this.loadFromStorage();
    this.current = { ...this.current, ...partial };
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.current));
      }
    } catch {
      // Ignore storage errors
    }
    return { ...this.current };
  }
}

export const SettingsService = new SettingsServiceImpl();
