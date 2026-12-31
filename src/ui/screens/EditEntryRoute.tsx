import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import type { EntryRecord } from '../../data/db';
import { deleteEntry, editEntry, getEntryById } from '../../data/entries';
import { translate, type Language, type TranslationKey } from '../../i18n/t';
import { BigButton } from '../components/BigButton';
import { TopBar } from '../components/TopBar';
import { EntryScreen } from './EntryScreen';

export interface EditEntryRouteProps {
  language: Language;
  memoryPaise: number;
  onMemoryChange: (memoryPaise: number) => void;
  onDone: () => void;
  onDeleted: () => void;
}

type LoadState =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'ready'; entry: EntryRecord };

export function EditEntryRoute({
  language,
  memoryPaise,
  onMemoryChange,
  onDone,
  onDeleted,
}: EditEntryRouteProps) {
  const { id } = useParams();
  const t = (key: TranslationKey) => translate(language, key);
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    if (!id) {
      setState({ status: 'missing' });
      return;
    }

    setState({ status: 'loading' });
    void getEntryById(id).then((result) => {
      if (!active) {
        return;
      }
      if (!result.ok || !result.data) {
        setState({ status: 'missing' });
        return;
      }
      setState({ status: 'ready', entry: result.data });
    });

    return () => {
      active = false;
    };
  }, [id]);

  if (state.status !== 'ready') {
    return (
      <div className="entry-screen">
        <TopBar
          title={t('appName')}
          variant="brand"
          showBack
          backLabel={t('back')}
          onBack={onDone}
        />
        <main className="entry-missing-body">
          <p className="entry-missing-text">
            {state.status === 'loading' ? t('loading') : t('entryNotFound')}
          </p>
          {state.status === 'missing' && (
            <BigButton variant="brand" fullWidth={false} onClick={onDone}>
              {t('back')}
            </BigButton>
          )}
        </main>
      </div>
    );
  }

  return (
    <EntryScreen
      key={state.entry.id}
      type={state.entry.type}
      language={language}
      initialEntry={state.entry}
      initialMemoryPaise={memoryPaise}
      onSave={(input) => editEntry(state.entry.id, input)}
      onDelete={() => deleteEntry(state.entry.id)}
      onMemoryChange={onMemoryChange}
      onSaved={onDone}
      onDeleted={onDeleted}
      onBack={onDone}
    />
  );
}
