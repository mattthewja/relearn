interface Props {
  location: string;
  reason: string;
  onShowFile: () => void;
}

export function LoadErrorBanner({ location, reason, onShowFile }: Props) {
  return (
    <div className="banner" role="alert">
      <p>
        <strong>Relearn couldn't read your topics file.</strong> It has been left as it is, and nothing
        will be saved until it can be read. Fix or move the file, then restart Relearn.
      </p>
      <p className="muted detail">{location}: {reason}</p>
      <button type="button" onClick={onShowFile}>Show the file</button>
    </div>
  );
}
