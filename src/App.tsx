import { useEffect, useState } from 'react';
import { HashRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { addEntry } from './data/entries';
import {
  getSavedLanguage,
  loadAppSettings,
  saveLanguage,
  updateAppSettings,
} from './data/settings';
import { requestPersistentStorage } from './data/storage';
import { translate, type Language } from './i18n/t';
import { EditEntryRoute } from './ui/screens/EditEntryRoute';
import { EntryScreen } from './ui/screens/EntryScreen';
import { HelpScreen } from './ui/screens/HelpScreen';
import { HomeScreen } from './ui/screens/HomeScreen';
import { ReportScreen } from './ui/screens/ReportScreen';
import { SettingsScreen } from './ui/screens/SettingsScreen';
import { shouldNavigateBack } from './ui/overlayStack';
import { UpdateBanner } from './ui/components/UpdateBanner';

function AppRoutes() {
  const navigate = useNavigate();
  const [language, setLanguage] = useState<Language>(() => getSavedLanguage());
  const [memoryPaise, setMemoryPaise] = useState(0);

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = translate(language, 'appName');
  }, [language]);

  useEffect(() => {
    void requestPersistentStorage();
    void loadAppSettings().then((loaded) => {
      if (loaded.ok) {
        setLanguage(loaded.data.language);
        setMemoryPaise(loaded.data.memoryPaise);
      }
    });
  }, []);

  function handleLanguageChange(nextLanguage: Language) {
    setLanguage(nextLanguage);
    saveLanguage(nextLanguage);
    void updateAppSettings({ language: nextLanguage });
  }

  function handleMemoryChange(nextMemory: number) {
    setMemoryPaise(nextMemory);
    void updateAppSettings({ memoryPaise: nextMemory });
  }

  function goBack() {
    if (shouldNavigateBack(window.history.state)) {
      navigate(-1);
    } else {
      navigate('/', { replace: true });
    }
  }

  function goBackAfterOverlay() {
    if (shouldNavigateBack(window.history.state)) {
      navigate(-2);
    } else {
      navigate('/', { replace: true });
    }
  }

  return (
    <>
      <Routes>
        <Route
          path="/"
        element={
          <HomeScreen
            language={language}
            onAddIn={() => navigate('/entry/in')}
            onAddOut={() => navigate('/entry/out')}
            onOpenReport={() => navigate('/report')}
            onOpenSettings={() => navigate('/settings')}
            onOpenHelp={() => navigate('/help')}
            onSelectEntry={(entry) => navigate(`/edit/${entry.id}`)}
          />
        }
      />
      <Route
        path="/entry/in"
        element={
          <EntryScreen
            key="entry-in"
            type="IN"
            language={language}
            initialMemoryPaise={memoryPaise}
            onSave={(input) => addEntry(input)}
            onMemoryChange={handleMemoryChange}
            onSaved={goBack}
            onBack={goBack}
          />
        }
      />
      <Route
        path="/entry/out"
        element={
          <EntryScreen
            key="entry-out"
            type="OUT"
            language={language}
            initialMemoryPaise={memoryPaise}
            onSave={(input) => addEntry(input)}
            onMemoryChange={handleMemoryChange}
            onSaved={goBack}
            onBack={goBack}
          />
        }
      />
      <Route
        path="/edit/:id"
        element={
          <EditEntryRoute
            language={language}
            memoryPaise={memoryPaise}
            onMemoryChange={handleMemoryChange}
            onDone={goBack}
            onDeleted={goBackAfterOverlay}
          />
        }
      />
      <Route
        path="/report"
        element={
          <ReportScreen
            language={language}
            onBack={goBack}
            onSelectEntry={(entry) => navigate(`/edit/${entry.id}`)}
          />
        }
      />
      <Route
        path="/settings"
        element={
          <SettingsScreen
            language={language}
            onLanguageChange={handleLanguageChange}
            onSettingsRestored={(next) => {
              setLanguage(next.language);
              setMemoryPaise(next.memoryPaise);
            }}
            onBack={goBack}
          />
        }
      />
      <Route
        path="/help"
        element={<HelpScreen language={language} onBack={goBack} />}
      />
      <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <UpdateBanner language={language} />
    </>
  );
}

export function App() {
  return (
    <HashRouter>
      <div className="app-shell">
        <AppRoutes />
      </div>
    </HashRouter>
  );
}
