import type { TopicDto } from '../../application/dto';

interface Props {
  topic: TopicDto;
  onRename: () => void;
  onNotes: () => void;
  onChangeDate: () => void;
  onRestart: () => void;
  onDelete: () => void;
}

export function ActionsMenu({ topic, onRename, onNotes, onChangeDate, onRestart, onDelete }: Props) {
  return (
    <div className="topic-actions">
      <button type="button" onClick={onRename}>Rename</button>
      <button type="button" onClick={onNotes}>{topic.notes ? 'Edit notes' : 'Add notes'}</button>
      {topic.due !== null && <button type="button" onClick={onChangeDate}>Change next date</button>}
      <button type="button" onClick={onRestart}>Restart at 1 day</button>
      <button type="button" className="danger" onClick={onDelete}>Delete</button>
    </div>
  );
}
