// In-memory adapters: used by tests, and when the page runs in a plain
// browser (npm run dev) instead of inside the Tauri app.
import type {
  AppDetails, AppInfoSource, Autostart, AutostartState, DataLocation, Notifier, PickedTopics, SettingsRepository, TopicFiles,
  TopicRepository, WindowTheme,
} from '../../application/ports';
import { DEFAULT_SETTINGS, type Settings, type Theme } from '../../application/settings';
import type { Topic } from '../../domain/topic';

export class MemoryTopicRepository implements TopicRepository {
  saves = 0;
  constructor(private topics: readonly Topic[] = [], private readonly failWith?: Error) {}

  async load(): Promise<Topic[]> {
    if (this.failWith) throw this.failWith;
    return [...this.topics];
  }

  async save(topics: readonly Topic[]): Promise<void> {
    this.topics = [...topics];
    this.saves++;
  }

  get saved(): readonly Topic[] {
    return this.topics;
  }
}

export class MemorySettingsRepository implements SettingsRepository {
  constructor(private settings: Settings = DEFAULT_SETTINGS) {}

  async load(): Promise<Settings> {
    return this.settings;
  }

  async save(settings: Settings): Promise<void> {
    this.settings = settings;
  }
}

export class MemoryNotifier implements Notifier {
  readonly sent: { title: string; body: string }[] = [];

  async notify(title: string, body: string): Promise<void> {
    this.sent.push({ title, body });
  }
}

export class MemoryAutostart implements Autostart {
  constructor(private readonly available = false, public current: AutostartState = 'off') {}

  async isAvailable(): Promise<boolean> {
    return this.available;
  }

  async state(): Promise<AutostartState> {
    return this.current;
  }

  async setEnabled(enabled: boolean): Promise<void> {
    this.current = enabled ? 'on' : 'off';
  }
}

export class MemoryDataLocation implements DataLocation {
  async revealTopicsFile(): Promise<void> {}
}

export class MemoryWindowTheme implements WindowTheme {
  applied: Theme | null = null;

  async apply(theme: Theme): Promise<void> {
    this.applied = theme;
  }
}

export class MemoryAppInfo implements AppInfoSource {
  constructor(private readonly info: AppDetails = { version: 'preview', dataFolder: 'Not saved (browser preview)' }) {}

  async details(): Promise<AppDetails> {
    return this.info;
  }
}

/** `picked` is what the user "chooses" to import; null means they cancel. */
export class MemoryTopicFiles implements TopicFiles {
  exported: { name: string; topics: readonly Topic[] } | null = null;
  constructor(public picked: PickedTopics | null = null, private readonly cancelSave = false) {}

  async save(topics: readonly Topic[], suggestedName: string): Promise<string | null> {
    if (this.cancelSave) return null;
    this.exported = { name: suggestedName, topics };
    return suggestedName;
  }

  async open(): Promise<PickedTopics | null> {
    return this.picked;
  }
}
