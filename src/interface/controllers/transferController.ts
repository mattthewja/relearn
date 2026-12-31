// Exporting and importing topics. Holds the checked file between showing the
// user what it contains and their decision, so the UI only sees the preview.
import type { ChangeDto, ExportResultDto, ImportPreviewDto } from '../../application/dto';
import { ImportFileError, ReadOnlyError } from '../../application/errors';
import type { ExportTopics } from '../../application/usecases/exportTopics';
import type { ChooseImportFile, ImportCandidate, ImportTopics } from '../../application/usecases/importTopics';
import { UserFacingError } from './userFacingError';

export interface TransferUseCases {
  readonly export: ExportTopics;
  readonly chooseFile: ChooseImportFile;
  readonly import: ImportTopics;
}

async function run<T>(what: string, action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (err) {
    if (err instanceof UserFacingError) throw err;
    if (err instanceof ImportFileError) throw new UserFacingError(err.message);
    if (err instanceof ReadOnlyError) throw new UserFacingError(`${what}: your topics could not be read.`);
    throw new UserFacingError(`${what}: ${err instanceof Error ? err.message : String(err)}`);
  }
}

export class TransferController {
  private candidate: ImportCandidate | null = null;

  constructor(private readonly useCases: TransferUseCases) {}

  /** Null if the user cancelled. */
  export(): Promise<ExportResultDto | null> {
    return run("Couldn't export", () => this.useCases.export.execute());
  }

  /** Pick a file and check it. Nothing changes until `confirmImport`. Null if the user cancelled. */
  async chooseImport(): Promise<ImportPreviewDto | null> {
    this.candidate = null;
    this.candidate = await run("Couldn't import", () => this.useCases.chooseFile.execute());
    return this.candidate?.preview ?? null;
  }

  /** `mode` is "add" or "replace". */
  confirmImport(mode: string): Promise<ChangeDto> {
    return run("Couldn't import", async () => {
      if (mode !== 'add' && mode !== 'replace') throw new UserFacingError(`Unknown import choice: ${mode}`);
      if (!this.candidate) throw new UserFacingError('Choose a file to import first.');
      const { topics } = this.candidate;
      const change = await this.useCases.import.execute({ topics, mode });
      this.candidate = null;
      return change;
    });
  }
}
