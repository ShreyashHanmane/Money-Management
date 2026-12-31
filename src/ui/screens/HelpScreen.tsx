import { translate, type Language, type TranslationKey } from '../../i18n/t';
import { HelpIllustration, type HelpIllustrationName } from '../components/HelpIllustrations';
import { Icon } from '../components/Icon';
import { TopBar } from '../components/TopBar';

export interface HelpScreenProps {
  language: Language;
  onBack: () => void;
}

interface HelpStep {
  illustration: HelpIllustrationName;
  titleKey: TranslationKey;
  bodyKey: TranslationKey;
}

const HELP_STEPS: readonly HelpStep[] = [
  { illustration: 'add', titleKey: 'helpAddTitle', bodyKey: 'helpAddBody' },
  { illustration: 'edit', titleKey: 'helpEditTitle', bodyKey: 'helpEditBody' },
  { illustration: 'report', titleKey: 'helpReportTitle', bodyKey: 'helpReportBody' },
  { illustration: 'backup', titleKey: 'helpBackupTitle', bodyKey: 'helpBackupBody' },
  { illustration: 'install', titleKey: 'helpInstallTitle', bodyKey: 'helpInstallBody' },
];

export function HelpScreen({ language, onBack }: HelpScreenProps) {
  const t = (key: TranslationKey) => translate(language, key);

  return (
    <div className="home-screen">
      <TopBar
        title={t('help')}
        variant="brand"
        showBack
        backLabel={t('back')}
        onBack={onBack}
      />

      <main className="help-body">
        <div className="help-list">
          {HELP_STEPS.map((step) => (
            <section key={step.illustration} className="help-step">
              <HelpIllustration name={step.illustration} />
              <div className="help-step-text">
                <h2 className="help-step-title">{t(step.titleKey)}</h2>
                <p className="help-step-body">{t(step.bodyKey)}</p>
              </div>
            </section>
          ))}
        </div>

        <p className="help-storage-note">
          <Icon name="lock" size={20} />
          <span>{t('localStorageNote')}</span>
        </p>
      </main>
    </div>
  );
}
