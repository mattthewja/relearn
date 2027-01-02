// The composition root: the only place that knows every layer. It picks the
// adapters (Tauri inside the app, in-memory in a plain browser) and wires
// them into use cases and controllers.
import { isTauri } from '@tauri-apps/api/core';
import type {
  AppInfoSource, Autostart, DataLocation, Notifier, SettingsRepository, TopicFiles, TopicRepository, WindowTheme,
} from '../application/ports';
import { TopicWorkspace } from '../application/topicWorkspace';
import { AddTopic } from '../application/usecases/addTopic';
import { ArchiveSubject, ArchiveTopic } from '../application/usecases/archiveTopics';
import { CheckDailyReminder } from '../application/usecases/checkDailyReminder';
import { DeleteRecall } from '../application/usecases/deleteRecall';
import { DeleteTopic } from '../application/usecases/deleteTopic';
import { AddQuestion, ChangeQuestion, DeleteQuestion } from '../application/usecases/editQuestions';
import { ExportTopics } from '../application/usecases/exportTopics';
import { GetCalendarMonth } from '../application/usecases/getCalendarMonth';
import { GetPastReviews } from '../application/usecases/getPastReviews';
import { GetProgress } from '../application/usecases/getProgress';
import { GetQuestions } from '../application/usecases/getQuestions';
import { ChooseImportFile, ImportTopics } from '../application/usecases/importTopics';
import { ListLoggableTopics } from '../application/usecases/listLoggableTopics';
import { ListTopics } from '../application/usecases/listTopics';
import { LoadTopics } from '../application/usecases/loadTopics';
import { LogPastReview } from '../application/usecases/logPastReview';
import { RenameTopic } from '../application/usecases/renameTopic';
import { RestartTopic } from '../application/usecases/restartTopic';
import { ReviewTopic } from '../application/usecases/reviewTopic';
import { SetNextDate } from '../application/usecases/setNextDate';
import {
  ApplyStartupSettings, GetAbout, GetSettings, SetOpenAtLogin, SetReminderTime, SetRemindersOn, SetTheme, SetWeekStart,
} from '../application/usecases/settingsUseCases';
import { SetReviewNote } from '../application/usecases/setReviewNote';
import { SetTopicNotes } from '../application/usecases/setTopicNotes';
import { GetSubjectColor, SetTopicSubject } from '../application/usecases/setTopicSubject';
import { KeepStudying, ShowStudy, StartStudy, StepStudy, StudyInReview } from '../application/usecases/studyQuestions';
import { UndoLastChange } from '../application/usecases/undoLastChange';
import {
  MemoryAppInfo, MemoryAutostart, MemoryDataLocation, MemoryNotifier, MemorySettingsRepository, MemoryTopicFiles,
  MemoryTopicRepository, MemoryWindowTheme,
} from '../infrastructure/memory/memoryAdapters';
import { RandomIdGenerator } from '../infrastructure/system/randomIdGenerator';
import { SystemClock } from '../infrastructure/system/systemClock';
import { SystemRandom } from '../infrastructure/system/systemRandom';
import { TauriSettingsRepository } from '../infrastructure/tauri/tauriSettingsRepository';
import { TauriAppInfo, TauriAutostart, TauriDataLocation, TauriNotifier, TauriWindowTheme } from '../infrastructure/tauri/tauriSystem';
import { TauriTopicFiles } from '../infrastructure/tauri/tauriTopicFiles';
import { TauriTopicRepository } from '../infrastructure/tauri/tauriTopicRepository';
import { startReminderScheduler } from '../interface/background/reminderScheduler';
import { SettingsController } from '../interface/controllers/settingsController';
import { TopicController } from '../interface/controllers/topicController';
import { TransferController } from '../interface/controllers/transferController';

export interface Container {
  readonly topics: TopicController;
  readonly settings: SettingsController;
  readonly transfer: TransferController;
  /** Starts background work (start-at-sign-in sync, reminders). Returns a stop function. */
  start(): () => void;
}

interface Adapters {
  topics: TopicRepository;
  settings: SettingsRepository;
  notifier: Notifier;
  autostart: Autostart;
  location: DataLocation;
  windowTheme: WindowTheme;
  appInfo: AppInfoSource;
  topicFiles: TopicFiles;
}

function tauriAdapters(): Adapters {
  return {
    topics: new TauriTopicRepository(),
    settings: new TauriSettingsRepository(),
    notifier: new TauriNotifier(),
    autostart: new TauriAutostart(),
    location: new TauriDataLocation(),
    windowTheme: new TauriWindowTheme(),
    appInfo: new TauriAppInfo(),
    topicFiles: new TauriTopicFiles(),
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
    windowTheme: new MemoryWindowTheme(),
    appInfo: new MemoryAppInfo(),
    topicFiles: new MemoryTopicFiles(),
  };
}

export function createContainer(adapters: Adapters = isTauri() ? tauriAdapters() : browserAdapters()): Container {
  const clock = new SystemClock();
  const ids = new RandomIdGenerator();
  const random = new SystemRandom();
  const workspace = new TopicWorkspace(adapters.topics);

  const topics = new TopicController(
    {
      load: new LoadTopics(workspace),
      list: new ListTopics(workspace, clock),
      calendar: new GetCalendarMonth(workspace, clock),
      add: new AddTopic(workspace, clock, ids),
      review: new ReviewTopic(workspace, clock),
      loggable: new ListLoggableTopics(workspace, clock),
      logReview: new LogPastReview(workspace, clock),
      pastReviews: new GetPastReviews(workspace, clock),
      deleteRecall: new DeleteRecall(workspace),
      setReviewNote: new SetReviewNote(workspace),
      setNextDate: new SetNextDate(workspace, clock),
      restart: new RestartTopic(workspace, clock),
      rename: new RenameTopic(workspace),
      setNotes: new SetTopicNotes(workspace),
      setSubject: new SetTopicSubject(workspace),
      subjectColor: new GetSubjectColor(workspace),
      archive: new ArchiveTopic(workspace),
      archiveSubject: new ArchiveSubject(workspace),
      progress: new GetProgress(workspace, clock),
      questions: new GetQuestions(workspace, clock),
      addQuestion: new AddQuestion(workspace, ids),
      changeQuestion: new ChangeQuestion(workspace),
      deleteQuestion: new DeleteQuestion(workspace),
      startStudy: new StartStudy(workspace, random),
      studyInReview: new StudyInReview(new StartStudy(workspace, random)),
      stepStudy: new StepStudy(workspace, clock),
      keepStudying: new KeepStudying(random),
      showStudy: new ShowStudy(workspace, clock),
      remove: new DeleteTopic(workspace),
      undo: new UndoLastChange(workspace),
    },
    adapters.location,
  );

  const settings = new SettingsController({
    get: new GetSettings(adapters.settings, adapters.autostart),
    setOpenAtLogin: new SetOpenAtLogin(adapters.settings, adapters.autostart),
    setReminderTime: new SetReminderTime(adapters.settings),
    setRemindersOn: new SetRemindersOn(adapters.settings),
    setTheme: new SetTheme(adapters.settings, adapters.windowTheme),
    setWeekStart: new SetWeekStart(adapters.settings),
    about: new GetAbout(adapters.appInfo),
  });

  const transfer = new TransferController({
    export: new ExportTopics(workspace, adapters.topicFiles, clock),
    chooseFile: new ChooseImportFile(workspace, adapters.topicFiles),
    import: new ImportTopics(workspace),
  });

  const reminder = new CheckDailyReminder(workspace, adapters.settings, adapters.notifier, clock);
  const applyStartup = new ApplyStartupSettings(adapters.settings, adapters.autostart, adapters.windowTheme);

  return {
    topics,
    settings,
    transfer,
    start() {
      applyStartup.execute().catch((err) => console.error('Could not apply startup settings', err));
      return startReminderScheduler(reminder);
    },
  };
}
