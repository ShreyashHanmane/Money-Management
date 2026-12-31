import { useRegisterSW } from 'virtual:pwa-register/react';
import { useState } from 'react';
import { translate, type Language, type TranslationKey } from '../../i18n/t';
import { shouldShowUpdateBanner } from './updateHelpers';

export interface UpdateBannerProps {
  language: Language;
}

export function UpdateBanner({ language }: UpdateBannerProps) {
  const t = (key: TranslationKey) => translate(language, key);
  const [dismissed, setDismissed] = useState(false);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError() {
      // Offline or restricted environments may skip SW registration; app keeps working.
    },
  });

  if (!shouldShowUpdateBanner(needRefresh, dismissed)) {
    return null;
  }

  function handleLater() {
    setDismissed(true);
    setNeedRefresh(false);
  }

  function handleReload() {
    void updateServiceWorker(true);
  }

  return (
    <div className="update-banner" role="status" aria-live="polite">
      <p className="update-banner-text">{t('updateReady')}</p>
      <div className="update-banner-actions">
        <button
          type="button"
          className="update-banner-btn update-banner-btn-later"
          onClick={handleLater}
        >
          {t('later')}
        </button>
        <button
          type="button"
          className="update-banner-btn update-banner-btn-reload"
          onClick={handleReload}
        >
          {t('reloadNow')}
        </button>
      </div>
    </div>
  );
}
