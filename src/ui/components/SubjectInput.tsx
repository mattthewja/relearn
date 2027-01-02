import { useId, type InputHTMLAttributes, type Ref } from 'react';
import type { SubjectDto } from '../../application/dto';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'list' | 'maxLength'> & {
  /** Offered while typing. */
  subjects: readonly SubjectDto[];
  ref?: Ref<HTMLInputElement>;
};

/** A text field for a subject, new or already in use. */
export function SubjectInput({ subjects, ...rest }: Props) {
  const listId = useId();
  return (
    <>
      <input {...rest} type="text" maxLength={60} {...(subjects.length > 0 ? { list: listId } : {})} />
      <datalist id={listId}>{subjects.map(({ name }) => <option key={name} value={name} />)}</datalist>
    </>
  );
}
