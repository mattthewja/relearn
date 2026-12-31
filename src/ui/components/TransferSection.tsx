import { useState } from 'react';
import type { ImportMode, ImportPreviewDto } from '../../application/dto';
import type { TransferController } from '../../interface/controllers/transferController';
import { countTopics } from '../format';

interface Props {
  transfer: TransferController;
  topicCount: number;
  ready: boolean;
  onImport: (mode: ImportMode) => void;
}

/** Export and import. Importing shows what the file holds before anything changes. */
export function TransferSection({ transfer, topicCount, ready, onImport }: Props) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [preview, setPreview] = useState<ImportPreviewDto | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage(null);
    setPreview(null);
    try {
      await action();
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : String(err), isError: true });
    } finally {
      setBusy(false);
    }
  }

  const exportTopics = () => run(async () => {
    const result = await transfer.export();
    if (result) setMessage({ text: `Exported ${countTopics(result.count)} to ${result.fileName}.`, isError: false });
  });

  const chooseFile = () => run(async () => setPreview(await transfer.chooseImport()));

  return (
    <section className="pref-section">
      <h3>Backup</h3>
      <div className="pref-row">
        <button type="button" disabled={busy || !ready || topicCount === 0} onClick={() => void exportTopics()}>Export topics…</button>
        <button type="button" disabled={busy || !ready} onClick={() => void chooseFile()}>Import topics…</button>
      </div>
      <div role="status">
        {message && <p className={message.isError ? 'transfer-error' : 'saved'}>{message.text}</p>}
        {preview && <p className="import-summary">{summary(preview)}</p>}
      </div>
      {preview && (
        <div className="pref-row">
          {preview.newCount > 0 && (
            <button type="button" className="primary" onClick={() => onImport('add')}>
              Add {countTopics(preview.newCount)}
            </button>
          )}
          {preview.currentCount > 0 && (
            <button type="button" className="danger" onClick={() => onImport('replace')}>
              Replace my {countTopics(preview.currentCount)}
            </button>
          )}
          <button type="button" className="link" onClick={() => setPreview(null)}>Cancel</button>
        </div>
      )}
    </section>
  );
}

function summary({ fileName, total, newCount }: ImportPreviewDto): string {
  const known = total - newCount;
  if (known === 0) return `${fileName} has ${countTopics(total)}, all new.`;
  if (newCount === 0) return `${fileName} has ${countTopics(total)}. You already have ${total === 1 ? 'it' : 'them all'}.`;
  return `${fileName} has ${countTopics(total)}: ${newCount} new, and ${known} you already have.`;
}
