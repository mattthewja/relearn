import { disable, enable, isEnabled } from '@tauri-apps/plugin-autostart';
import { isPermissionGranted, requestPermission, sendNotification } from '@tauri-apps/plugin-notification';
import type { Autostart, DataLocation, Notifier } from '../../application/ports';
import { appInfo, revealDataFile } from './dataFiles';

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

  async setEnabled(enabled: boolean): Promise<void> {
    if ((await isEnabled()) === enabled) return;
    await (enabled ? enable() : disable());
  }
}

export class TauriDataLocation implements DataLocation {
  revealTopicsFile(): Promise<void> {
    return revealDataFile('topics.json');
  }
}
