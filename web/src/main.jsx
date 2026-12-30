import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/600.css';
import '@fontsource/space-grotesk/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/600.css';
import '@fontsource/cinzel/600.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/grenze/600.css';
import '@fontsource/grenze/700.css';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import '@fontsource/alegreya-sans/800.css';
import './styles.css';
import './theme-ingame.css';
import './theme-v2.css';
import './theme-v3.css';
import './bars.css';
import './desk.css';
import './house.css';
import App from './App.jsx';
import { AppProvider } from './lib/store.jsx';
import { initScroll } from './lib/scroll.js';
import QuestMini from './components/v3/QuestMini.jsx';
import TrainMini from './components/v3/TrainMini.jsx';
import BarMini from './components/v3/BarMini.jsx';

if (window.tick?.desktop) document.documentElement.classList.add('desktop');

// Het kleine venster (quest helper of trainen) draait los: geen tweede store, geen dubbele meldingen
const mini = window.location.hash.match(/^#\/questmini\/([^?]+)/);
if (mini) document.documentElement.classList.add('mini'); else initScroll();

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {mini && /^bars:/.test(decodeURIComponent(mini[1])) ? <BarMini style={decodeURIComponent(mini[1]).slice(5)} /> : mini && /^train:/.test(decodeURIComponent(mini[1])) ? <TrainMini skill={decodeURIComponent(mini[1]).slice(6)} /> : mini ? <QuestMini title={decodeURIComponent(mini[1])} /> : <AppProvider><App /></AppProvider>}
  </React.StrictMode>,
);
