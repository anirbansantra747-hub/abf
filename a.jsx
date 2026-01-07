import React, { useState, useEffect, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, collection, doc, setDoc, onSnapshot, updateDoc, 
  serverTimestamp, arrayUnion, getDoc 
} from 'firebase/firestore';
import { 
  getAuth, 
  signInAnonymously, 
  signInWithCustomToken, 
  onAuthStateChanged 
} from 'firebase/auth';
import { 
  Wifi, Zap, Skull, ShieldAlert, RefreshCw, Copy, Smartphone, 
  Gamepad2, Loader2, Trophy, Ghost, Ban
} from 'lucide-react';

/* -----------------------------------------------------------------------
  🔥 PAGAL TIC TAC TOE - CONFIGURATION
  To host this on GitHub Pages:
  1. Create a Firebase Project
  2. Enable Firestore & Anonymous Auth
  3. Replace the 'firebaseConfig' object below with YOUR own keys.
  -----------------------------------------------------------------------
*/

// --- FIREBASE SETUP ---
const getFirebaseConfig = () => {
  if (typeof __firebase_config !== 'undefined') {
    return JSON.parse(__firebase_config);
  }
  return {
    apiKey: "YOUR_API_KEY_HERE",
    authDomain: "your-project.firebaseapp.com",
    projectId: "your-project-id",
    storageBucket: "your-project.appspot.com",
    messagingSenderId: "00000000000",
    appId: "1:00000000:web:00000000"
  };
};

const app = initializeApp(getFirebaseConfig());
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'pagal-tic-tac-toe';

// --- CHAOS CONSTANTS ---
const WIN_PATTERNS = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // Cols
  [0, 4, 8], [2, 4, 6]             // Diagonals
];

const TAUNTS = [
  "Bhai, rehne de.",
  "Skill issue.",
  "Kya gunda banega re tu?",
  "Overconfidence le dooba.",
  "Lagta hai script me haar likhi hai.",
  "Mummy ko bol phone lele.",
  "Logic has left the chat."
];

// --- MAIN APP COMPONENT ---
export default function App() {
  const [user, setUser] = useState(null);
  const [view, setView] = useState('menu'); // menu, lobby, game
  const [gameId, setGameId] = useState('');
  const [gameState, setGameState] = useState(null);
  const [playerName, setPlayerName] = useState('');
  const [copyFeedback, setCopyFeedback] = useState(false);
  const [localTaunt, setLocalTaunt] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [overlayMsg, setOverlayMsg] = useState(null);

  // 1. Auth Init
  useEffect(() => {
    const initAuth = async () => {
      if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
        try {
          await signInWithCustomToken(auth, __initial_auth_token);
        } catch (e) {
          await signInAnonymously(auth);
        }
      } else {
        await signInAnonymously(auth);
      }
    };
    initAuth();
    
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      if (u) setUser(u);
    });
    return () => unsubscribe();
  }, []);

  // 2. Game Listener
  useEffect(() => {
    if (!gameId || !user) return;

    const gameRef = doc(db, 'artifacts', appId, 'public', 'data', 'matches', `games_${gameId}`);
    
    const unsubscribe = onSnapshot(gameRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setGameState(data);
        
        // Handle Chaos Overlays
        if (data.chaosLog && data.chaosLog.length > 0) {
          const lastLog = data.chaosLog[data.chaosLog.length - 1];
          if (Date.now() - lastLog.timestamp < 3000) {
             triggerVisualChaos(lastLog.type, lastLog.message);
          }
        }

        if (data.status === 'playing') setView('game');
        if (data.status === 'finished') setView('game');
      } else {
        if (view === 'game') {
          setView('menu');
          alert("Game ended or invalid ID.");
        }
      }
    }, (error) => {
      // Silent error handling for permissions to avoid spam
      console.log("Sync update");
    });

    return () => unsubscribe();
  }, [gameId, user, view]);

  // --- ACTIONS ---

  const createGame = async () => {
    if (!playerName.trim()) return alert("Naam toh bata bhai!");
    if (!user) return alert("Connecting... wait kar.");
    setIsProcessing(true);
    
    try {
      const newGameId = Math.floor(1000 + Math.random() * 9000).toString();
      const gameRef = doc(db, 'artifacts', appId, 'public', 'data', 'matches', `games_${newGameId}`);

      await setDoc(gameRef, {
        hostId: user.uid,
        hostName: playerName,
        guestId: null,
        guestName: null,
        turn: 'X',
        board: Array(9).fill(null),
        status: 'waiting',
        winner: null,
        chaosLog: [],
        createdAt: serverTimestamp(),
        players: {
          [user.uid]: 'X'
        },
        symbols: {
          'X': user.uid,
          'O': null
        }
      });

      setGameId(newGameId);
      setView('lobby');
    } catch (err) {
      alert("Error creating game: " + err.message);
    }
    setIsProcessing(false);
  };

  const joinGame = async () => {
    if (!playerName.trim()) return alert("Naam bata pehle!");
    if (!gameId.trim()) return alert("Game ID kaun daalega?");
    if (!user) return alert("Connecting...");
    setIsProcessing(true);

    try {
      const gameRef = doc(db, 'artifacts', appId, 'public', 'data', 'matches', `games_${gameId}`);
      const snap = await getDoc(gameRef);

      if (!snap.exists()) {
        setIsProcessing(false);
        return alert("Galat ID hai boss. Check kar.");
      }

      const data = snap.data();
      if (data.guestId) {
        setIsProcessing(false);
        return alert("Housefull hai bhai. Late ho gaya tu.");
      }

      await updateDoc(gameRef, {
        guestId: user.uid,
        guestName: playerName,
        status: 'playing',
        [`players.${user.uid}`]: 'O',
        [`symbols.O`]: user.uid
      });

      setView('game');
    } catch (err) {
      alert("Error joining game: " + err.message);
    }
    setIsProcessing(false);
  };

  const triggerVisualChaos = (type, message) => {
    setOverlayMsg({ type, message });
    setTimeout(() => setOverlayMsg(null), 3000);
  };

  const handleMove = async (index) => {
    if (!gameState || gameState.status !== 'playing') return;
    
    // --- IDENTITY CHECK ---
    let mySymbol = null;
    if (gameState.symbols && gameState.symbols.X === user.uid) mySymbol = 'X';
    else if (gameState.symbols && gameState.symbols.O === user.uid) mySymbol = 'O';

    if (!mySymbol) {
      // Fallback for older games or glitches
      if (gameState.hostId === user.uid) mySymbol = 'X';
      else if (gameState.guestId === user.uid) mySymbol = 'O';
    }

    if (gameState.turn !== mySymbol) {
      showToast("Ruk ja bhai, teri baari nahi hai.");
      return;
    }

    if (gameState.board[index] !== null) {
      showToast("Andha hai kya? Already bhara hai.");
      return;
    }

    // --- GAME LOGIC ---
    let newBoard = [...gameState.board];
    newBoard[index] = mySymbol;
    
    let opponentSymbol = mySymbol === 'X' ? 'O' : 'X';
    let nextTurn = opponentSymbol;
    let newStatus = 'playing';
    let newWinner = null;
    let chaosEvent = null;
    
    const isStandardWin = checkWin(newBoard, mySymbol);
    const isDraw = !newBoard.includes(null);

    // --- CHAOS RNG ---
    const roll = Math.random();

    // 1. RULE: Cursed Center (Instant Loss)
    // 20% chance if playing center
    if (index === 4 && roll < 0.2) {
      newWinner = opponentSymbol; 
      newStatus = 'finished';
      chaosEvent = { 
        type: 'CURSED', 
        message: '💀 CURSED CENTER! Forbidden move. YOU DIED.', 
        timestamp: Date.now() 
      };
    }
    // 2. RULE: Winner is Loser (Betrayal)
    // 25% chance on win
    else if (isStandardWin) {
      if (roll < 0.25) {
        newWinner = opponentSymbol; // Betrayal
        newStatus = 'finished';
        chaosEvent = { 
          type: 'BETRAYAL', 
          message: '💔 CONGRATULATIONS! YOU LOST! (Winner is Loser Rule)', 
          timestamp: Date.now() 
        };
      } else {
        newWinner = mySymbol; // Normal Win
        newStatus = 'finished';
      }
    }
    // 3. RULE: Earthquake (Board Shuffle)
    // 15% chance mid-game
    else if (!isDraw && !newWinner && roll < 0.15) {
       const filledIndices = newBoard.map((val, i) => val ? i : -1).filter(i => i !== -1);
       if (filledIndices.length >= 2) {
          const idx1 = filledIndices[Math.floor(Math.random() * filledIndices.length)];
          const idx2 = filledIndices[Math.floor(Math.random() * filledIndices.length)];
          const temp = newBoard[idx1];
          newBoard[idx1] = newBoard[idx2];
          newBoard[idx2] = temp;
          chaosEvent = {
            type: 'EARTHQUAKE',
            message: '🌍 EARTHQUAKE! The board just vomited.',
            timestamp: Date.now()
          };
       }
    }
    // 4. RULE: Parent Interference (Turn Skipped - Move Cancelled)
    // 10% chance
    else if (!isDraw && !newWinner && roll > 0.90) {
      // CRITICAL FIX: To avoid deadlock, we CANCEL the move on the board
      // AND pass the turn to the opponent. So it's a true "lost turn".
      newBoard[index] = null; // Remove the X/O just played
      nextTurn = opponentSymbol; // Turn still passes
      chaosEvent = {
        type: 'PARENT',
        message: '📵 MOM CAME IN! Move Cancelled & Turn Lost!',
        timestamp: Date.now()
      };
    }
    // 5. RULE: Gaslighting (Move Deleted, Turn Passes)
    // 5% chance
    else if (!isDraw && !newWinner && roll > 0.4 && roll < 0.45) {
       newBoard[index] = null; // Remove move
       nextTurn = opponentSymbol; // Turn passes anyway
       chaosEvent = {
         type: 'GASLIGHT',
         message: '😵 GASLIGHTING: "You never played there." Move deleted.',
         timestamp: Date.now()
       };
    }
    // 6. Normal Draw
    else if (isDraw) {
      newStatus = 'finished';
      newWinner = 'draw';
    }

    const gameRef = doc(db, 'artifacts', appId, 'public', 'data', 'matches', `games_${gameId}`);
    
    const updatePayload = {
      board: newBoard,
      turn: nextTurn,
      status: newStatus,
      winner: newWinner
    };

    if (chaosEvent) {
      updatePayload.chaosLog = arrayUnion(chaosEvent);
    }

    try {
      await updateDoc(gameRef, updatePayload);
    } catch (err) {
      console.error("Move failed:", err);
      showToast("Internet issue? Move failed.");
    }
  };

  const checkWin = (board, symbol) => {
    return WIN_PATTERNS.some(pattern => 
      pattern.every(index => board[index] === symbol)
    );
  };

  const showToast = (msg) => {
    setLocalTaunt(msg);
    setTimeout(() => setLocalTaunt(null), 2500);
  };

  const resetGame = async () => {
    if (!gameId) return;
    const gameRef = doc(db, 'artifacts', appId, 'public', 'data', 'matches', `games_${gameId}`);
    try {
      await updateDoc(gameRef, {
        board: Array(9).fill(null),
        turn: 'X',
        status: 'playing',
        winner: null,
        chaosLog: []
      });
    } catch(err) {
      console.error("Reset failed", err);
    }
  };

  const copyToClipboard = () => {
    const textArea = document.createElement("textarea");
    textArea.value = gameId;
    textArea.style.position = "fixed";
    textArea.style.left = "-9999px";
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    try {
      document.execCommand('copy');
      setCopyFeedback(true);
      setTimeout(() => setCopyFeedback(false), 2000);
    } catch (err) {
      showToast("Copy fail hua. Manual kar le.");
    }
    document.body.removeChild(textArea);
  };

  if (!user) return <div className="min-h-screen bg-orange-500 flex items-center justify-center text-white"><Loader2 className="animate-spin w-12 h-12" /></div>;

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-600 via-purple-700 to-indigo-900 font-sans text-white overflow-hidden select-none">
      
      {/* BACKGROUND DECORATION */}
      <div className="fixed inset-0 opacity-10 pointer-events-none">
        <div className="absolute top-10 left-10 text-9xl">❌</div>
        <div className="absolute bottom-10 right-10 text-9xl">⭕</div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-[20rem] rotate-12">🤪</div>
      </div>

      {/* FULLSCREEN CHAOS OVERLAY */}
      {overlayMsg && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 p-6 text-center animate-in fade-in zoom-in duration-300">
          <h1 className="text-6xl mb-4">
            {overlayMsg.type === 'PARENT' ? '📵' : 
             overlayMsg.type === 'EARTHQUAKE' ? '🌋' : 
             overlayMsg.type === 'CURSED' ? '☠️' : '🤡'}
          </h1>
          <h2 className="text-3xl md:text-5xl font-extrabold text-yellow-400 tracking-tighter uppercase drop-shadow-md">
            {overlayMsg.type}
          </h2>
          <p className="mt-4 text-xl md:text-2xl text-white font-bold">{overlayMsg.message}</p>
        </div>
      )}

      {/* HEADER */}
      <header className="relative z-10 p-4 flex justify-between items-center bg-black/20 backdrop-blur-md border-b border-white/10">
        <div className="flex items-center gap-2">
          <Skull className="text-yellow-400 w-8 h-8" />
          <h1 className="text-xl md:text-2xl font-black tracking-widest text-yellow-400">PAGAL TIC TAC TOE</h1>
        </div>
        <div className="text-xs md:text-sm font-mono opacity-70">
          Indian Chaos Edition 🇮🇳
        </div>
      </header>

      {/* MAIN CONTENT AREA */}
      <main className="relative z-10 container mx-auto px-4 py-8 flex flex-col items-center justify-center min-h-[80vh]">
        
        {view === 'menu' && (
          <div className="w-full max-w-md bg-white/10 backdrop-blur-xl p-8 rounded-3xl border border-white/20 shadow-2xl flex flex-col gap-6 transform transition-all hover:scale-[1.02]">
            <div className="text-center space-y-2">
              <h2 className="text-3xl font-bold">Kaun hai tu?</h2>
              <input 
                type="text" 
                placeholder="Enter your name" 
                className="w-full bg-black/40 text-white p-4 rounded-xl text-center text-xl font-bold placeholder-white/30 outline-none focus:ring-4 focus:ring-yellow-400 transition-all"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                maxLength={12}
              />
            </div>

            <div className="grid grid-cols-1 gap-4">
              <button 
                onClick={createGame} 
                disabled={isProcessing}
                className="group relative bg-yellow-500 hover:bg-yellow-400 text-black p-5 rounded-2xl font-black text-xl uppercase tracking-wider flex items-center justify-center gap-3 transition-all active:scale-95 shadow-[0_8px_0_rgb(180,83,9)] hover:shadow-[0_4px_0_rgb(180,83,9)] hover:translate-y-1"
              >
                {isProcessing ? <Loader2 className="animate-spin"/> : <Gamepad2 />}
                Create Room
              </button>
              
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-white/20"></span>
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-transparent px-2 text-white/50 font-bold">OR JOIN</span>
                </div>
              </div>

              <div className="flex gap-2">
                <input 
                  type="number" 
                  placeholder="Enter Code" 
                  className="flex-1 bg-black/40 text-white p-4 rounded-xl text-center text-xl font-bold placeholder-white/30 outline-none focus:ring-2 focus:ring-white/50"
                  value={gameId}
                  onChange={(e) => setGameId(e.target.value)}
                />
                <button 
                  onClick={joinGame}
                  disabled={isProcessing}
                  className="bg-purple-600 hover:bg-purple-500 text-white px-6 rounded-xl font-bold shadow-lg transition-all active:scale-95"
                >
                  JOIN
                </button>
              </div>
            </div>
            
            <p className="text-center text-xs opacity-60 mt-4">
              *Warning: This game cheats. Don't cry.
            </p>
          </div>
        )}

        {view === 'lobby' && (
          <div className="w-full max-w-md bg-black/30 backdrop-blur-md p-8 rounded-3xl text-center space-y-6 animate-in slide-in-from-bottom-10">
            <h2 className="text-2xl font-bold text-yellow-400">Waiting for Bakra...</h2>
            
            <div className="bg-white/10 p-6 rounded-2xl border border-dashed border-white/30 flex flex-col items-center gap-2">
              <span className="text-sm uppercase tracking-widest opacity-70">Room Code</span>
              <div 
                onClick={copyToClipboard}
                className="text-6xl font-black tracking-tighter cursor-pointer hover:text-yellow-300 transition-colors flex items-center gap-3"
              >
                {gameId} <Copy className="w-6 h-6 opacity-50"/>
              </div>
              {copyFeedback && <span className="text-green-400 text-sm font-bold">Copied! Bhej de WhatsApp pe.</span>}
            </div>

            <div className="flex justify-center gap-4 py-4">
              <div className="flex flex-col items-center">
                <div className="w-16 h-16 bg-blue-500 rounded-full flex items-center justify-center text-3xl font-bold shadow-lg mb-2">
                  X
                </div>
                <span className="font-bold">{gameState?.hostName || 'You'}</span>
              </div>
              <div className="flex items-center">
                <div className="w-10 h-1 bg-white/20 rounded-full animate-pulse"></div>
              </div>
              <div className="flex flex-col items-center opacity-50">
                <div className="w-16 h-16 bg-white/10 rounded-full flex items-center justify-center text-3xl font-bold border-2 border-dashed border-white/30 mb-2">
                  ?
                </div>
                <span className="text-sm">Waiting...</span>
              </div>
            </div>
            
            <p className="text-sm opacity-60">Share the code. Don't play with yourself.</p>
          </div>
        )}

        {view === 'game' && gameState && (
          <div className="w-full max-w-2xl flex flex-col items-center gap-6">
            
            {/* SCOREBOARD */}
            <div className="flex w-full justify-between items-center bg-black/40 p-4 rounded-2xl backdrop-blur-sm">
              <div className={`flex flex-col items-center transition-all ${gameState.turn === 'X' ? 'scale-110 opacity-100' : 'opacity-50'}`}>
                 <span className="text-xs font-bold uppercase text-blue-400">Host (X)</span>
                 <span className="text-xl font-bold">{gameState.hostName}</span>
              </div>
              
              <div className="text-center">
                <div className="text-xs uppercase opacity-50 mb-1">Status</div>
                {gameState.winner ? (
                  <span className="px-3 py-1 bg-green-500 text-black font-black rounded-full text-sm animate-bounce inline-block">
                    GAME OVER
                  </span>
                ) : (
                  <span className="px-3 py-1 bg-yellow-500/20 text-yellow-300 border border-yellow-500/50 rounded-full text-xs font-bold">
                    {gameState.turn === 'X' ? `${gameState.hostName}'s Turn` : `${gameState.guestName}'s Turn`}
                  </span>
                )}
              </div>

              <div className={`flex flex-col items-center transition-all ${gameState.turn === 'O' ? 'scale-110 opacity-100' : 'opacity-50'}`}>
                 <span className="text-xs font-bold uppercase text-red-400">Guest (O)</span>
                 <span className="text-xl font-bold">{gameState.guestName}</span>
              </div>
            </div>

            {/* THE BOARD */}
            <div className="relative">
              {/* Board Overlay for Finished Game */}
              {gameState.winner && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/80 rounded-2xl backdrop-blur-sm p-4 text-center">
                   {gameState.winner === 'draw' ? (
                     <>
                      <h2 className="text-4xl font-black text-gray-400 mb-2">DRAW 😐</h2>
                      <p className="text-lg">Boring. Play again.</p>
                     </>
                   ) : (
                     <>
                      <Trophy className="w-16 h-16 text-yellow-400 mb-4 animate-bounce"/>
                      <h2 className="text-4xl font-black text-white mb-2">
                        {gameState.winner === 'X' ? gameState.hostName : gameState.guestName} WINS!
                      </h2>
                      <p className="text-red-400 font-bold italic">"{TAUNTS[Math.floor(Math.random() * TAUNTS.length)]}"</p>
                     </>
                   )}
                   <button 
                     onClick={resetGame}
                     className="mt-6 bg-white text-black px-8 py-3 rounded-full font-bold hover:bg-gray-200 transition-colors flex items-center gap-2"
                   >
                     <RefreshCw className="w-5 h-5"/> Rematch
                   </button>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3 bg-white/5 p-4 rounded-3xl border border-white/10 shadow-2xl">
                {gameState.board.map((cell, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleMove(idx)}
                    disabled={!!gameState.winner || (cell !== null)}
                    className={`
                      w-20 h-20 md:w-28 md:h-28 rounded-xl flex items-center justify-center text-5xl font-black shadow-inner
                      transition-all duration-200 
                      ${cell === 'X' ? 'bg-blue-600/20 text-blue-400 border-2 border-blue-500/50' : ''}
                      ${cell === 'O' ? 'bg-red-600/20 text-red-400 border-2 border-red-500/50' : ''}
                      ${!cell && !gameState.winner ? 'bg-white/5 hover:bg-white/10 active:scale-95 cursor-pointer' : ''}
                      ${gameState.winner ? 'cursor-not-allowed opacity-50' : ''}
                    `}
                  >
                    {cell && (
                      <span className="animate-in zoom-in spin-in-12 duration-300">
                        {cell}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* TAUNT TOAST */}
            {localTaunt && (
              <div className="fixed bottom-10 left-1/2 transform -translate-x-1/2 bg-red-600 text-white px-6 py-3 rounded-full font-bold shadow-xl animate-in slide-in-from-bottom-5 z-50 whitespace-nowrap">
                {localTaunt}
              </div>
            )}

            {/* LAST CHAOS LOG */}
            {gameState.chaosLog && gameState.chaosLog.length > 0 && (
               <div className="max-w-md w-full bg-yellow-500/10 border border-yellow-500/30 p-3 rounded-lg text-xs md:text-sm text-yellow-200 text-center italic">
                 Last Chaos: {gameState.chaosLog[gameState.chaosLog.length - 1].message}
               </div>
            )}

          </div>
        )}

      </main>
      
      <footer className="relative z-10 text-center pb-4 opacity-40 text-xs">
         Built with 😡 & ☕ for Pagal Log.
      </footer>
    </div>
  );
}
