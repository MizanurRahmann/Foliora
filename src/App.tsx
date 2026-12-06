import "./App.scss";
import GlobalLayout from "./modules/global/components/globalLayout/GlobalLayout";
import { SettingsProvider } from "./modules/settings/SettingsContext";

function App() {
  return (
    <main>
      <SettingsProvider>
        <GlobalLayout />
      </SettingsProvider>
    </main>
  );
}

export default App;