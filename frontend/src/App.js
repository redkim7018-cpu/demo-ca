import './App.css';
import { Routes, Route } from 'react-router-dom';
import Room from './pages/Room';
import Lobby from './pages/Lobby';
import Game from './pages/Game';
import Main from './pages/Main';
import FalseApproach from './pages/FalseApproach';
import { useState, useEffect, createContext } from 'react';

export const PlayerContext = createContext();

function App() {

  const [username, setUsername] = useState(null);

  useEffect(() => {
    // 나가면 개인정보 지우기
    return () => setUsername(null);
  }, []);
  
  if (username)
    return (
      <div className="App">
        <PlayerContext.Provider value={{ username, setUsername }}>
          <Routes>
            <Route path="/*" element={<Lobby />} />
            <Route path="/room/:room_id" element={<Room />} />
            <Route path="/game/:game_id" element={<Game />} />
          </Routes>
        </PlayerContext.Provider>
      </div>
    )
  else 
    return (
      <div className="App">
        <PlayerContext.Provider value={{ username, setUsername }}>
          <Routes>
            <Route path="/" element={<Main />} />
            <Route path="/login" element={<Main />} />
            <Route path="/*" element={<FalseApproach />} />
          </Routes>
        </PlayerContext.Provider>
      </div>
    )
}

export default App;
