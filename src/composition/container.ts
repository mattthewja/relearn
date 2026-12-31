// The composition root: the only place that knows every layer. It picks the
// adapters (Tauri inside the app, in-memory in a plain browser) and wires
// them into use cases and controllers.
import { isTauri } from '@tauri-apps/api/core';
import type { Autostart, DataLocation, Notifier, SettingsRepository, TopicRepository } from '../application/ports';
import { TopicWorkspace } from '../application/topicWorkspace';
import { AddTopic } from '../application/usecases/addTopic';
import { CheckDailyReminder } from '../application/usecases/checkDailyReminder';
import { DeleteTopic } from '../application/usecases/deleteTopic';
import { ListTopics } from '../application/usecases/listTopics';
import { LoadTopics } from '../application/usecases/loadTopics';
import { RenameTopic } from '../application/usecases/renameTopic';
import { RestartTopic } from '../application/usecases/restartTopic';
import { ReviewTopic } from '../application/usecases/reviewTopic';
import { SetNextDate } from '../application/usecases/setNextDate';
import { ApplyStartupSettings, GetSettings, SetOpenAtLogin } from '../application/usecases/settingsUseCases';
import { SetTopicNotes } from '../application/usecases/setTopicNotes';
import { UndoLastChange } from '../application/usecases/undoLastChange';
import {
  MemoryAutostart, MemoryDataLocation, MemoryNotifier, MemorySettingsRepository, MemoryTopicRepository,
} from '../infrastructure/memory/memoryAdapters';
import { RandomIdGenerator } from '../infrastructure/system/randomIdGenerator';
import { SystemClock } from '../infrastructure/system/systemClock';
import { TauriSettingsRepository } from '../infrastructure/tauri/tauriSettingsRepository';
import { TauriAutostart, TauriDataLocation, TauriNotifier } from '../infrastructure/tauri/tauriSystem';
import { TauriTopicRepository } from '../infrastructure/tauri/tauriTopicRepository';
import { startReminderScheduler } from '../interface/background/reminderScheduler';
import { SettingsController } from '../interface/controllers/settingsController';
import { TopicController } from '../interface/controllers/topicController';

export interface Container {
  readonly topics: TopicController;
  readonly settings: SettingsController;
  /** Starts background work (start-at-sign-in sync, reminders). Returns a stop function. */
  start(): () => void;
}

interface Adapters {
  topics: TopicRepository;
  settings: SettingsRepository;
  notifier: Notifier;
  autostart: Autostart;
  location: DataLocation;
}

function tauriAdapters(): Adapters {
  return {
    topics: new TauriTopicRepository(),
    settings: new TauriSettingsRepository(),
    notifier: new TauriNotifier(),
    autostart: new TauriAutostart(),
    location: new TauriDataLocation(),
  };
}

/** For working on the screen in a browser with `npm run dev`. Nothing is saved. */
function browserAdapters(): Adapters {
  return {
    topics: new MemoryTopicRepository(),
    settings: new MemorySettingsRepository(),
    notifier: new MemoryNotifier(),
    autostart: new MemoryAutostart(false),
    location: new MemoryDataLocation(),
  };
}

export function createContainer(adapters: Adapters = isTauri() ? tauriAdapters() : browserAdapters()): Container {
  const clock = new SystemClock();
  const workspace = new TopicWorkspace(adapters.topics);

  const topics = new TopicController(
    {
      load: new LoadTopics(workspace),
      list: new ListTopics(workspace, clock),
      add: new AddTopic(workspace, clock, new RandomIdGenerator()),
      review: new ReviewTopic(workspace, clock),
      setNextDate: new SetNextDate(workspace, clock),
      restart: new RestartTopic(workspace, clock),
      rename: new RenameTopic(workspace),
      setNotes: new SetTopicNotes(workspace),
      remove: new DeleteTopic(workspace),
      undo: new UndoLastChange(workspace),
    },
    adapters.location,
  );

  const settings = new SettingsController(
    new GetSettings(adapters.settings, adapters.autostart),
    new SetOpenAtLogin(adapters.settings, adapters.autostart),
  );

  const reminder = new CheckDailyReminder(workspace, adapters.settings, adapters.notifier, clock);
  const applyStartup = new ApplyStartupSettings(adapters.settings, adapters.autostart);

  return {
    topics,
    settings,
    start() {
      applyStartup.execute().catch((err) => console.error('Could not apply start-at-sign-in setting', err));
      return startReminderScheduler(reminder);
    },
  };
}
