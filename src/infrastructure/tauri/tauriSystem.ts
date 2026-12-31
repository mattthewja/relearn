import { disable, enable } from '@tauri-apps/plugin-autostart';
import { isPermissionGranted, requestPermission, sendNotification } from '@tauri-apps/plugin-notification';
import { getCurrentWindow } from '@tauri-apps/api/window';
import type { AppDetails, AppInfoSource, Autostart, AutostartState, DataLocation, Notifier, WindowTheme } from '../../application/ports';
import type { Theme } from '../../application/settings';
import { appInfo, revealDataFile, startupState } from './dataFiles';

export class TauriNotifier implements Notifier {
  async notify(title: string, body: string): Promise<void> {
    let granted = await isPermissionGranted();
    if (!granted) granted = (await requestPermission()) === 'granted';
    if (granted) sendNotification({ title, body });
  }
}

/** Start at sign-in. Only installed builds register themselves. */
export class TauriAutostart implements Autostart {
  async isAvailable(): Promise<boolean> {
    return (await appInfo()).packaged;
  }

  state(): Promise<AutostartState> {
    return startupState();
  }

  async setEnabled(enabled: boolean): Promise<void> {
    await (enabled ? enable() : disable());
  }
}

export class TauriDataLocation implements DataLocation {
  revealTopicsFile(): Promise<void> {
    return revealDataFile('topics.json');
  }
}

/** The window frame (title bar); the page follows the theme through CSS. */
export class TauriWindowTheme implements WindowTheme {
  apply(theme: Theme): Promise<void> {
    return getCurrentWindow().setTheme(theme === 'system' ? null : theme);
  }
}

export class TauriAppInfo implements AppInfoSource {
  async details(): Promise<AppDetails> {
    const { version, dataFolder } = await appInfo();
    return { version, dataFolder };
  }
}
