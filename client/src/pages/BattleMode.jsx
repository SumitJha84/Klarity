import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import io from 'socket.io-client';
import useSessionStore from '../store/useSessionStore';
import { getSocketUrl } from '../lib/apiBase';

export default function BattleMode() {
  const [socket, setSocket] = useState(null);
  const [roomId, setRoomId] = useState('');
  const [joined, setJoined] = useState(false);
  const [players, setPlayers] = useState([]);
  const [question, setQuestion] = useState(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [scores, setScores] = useState({});
  const [battleEnded, setBattleEnded] = useState(false);
  const [winner, setWinner] = useState(null);
  const [waiting, setWaiting] = useState(false);
  const [answered, setAnswered] = useState(false);
  const [lastResult, setLastResult] = useState(null);

  const uuid = useSessionStore(s => s.uuid);
  const nickname = useSessionStore(s => s.nickname);
  const integrity = useSessionStore(s => s.integrity);

  const socketUrl = getSocketUrl();

  useEffect(() => {
    const s = io(socketUrl);
    setSocket(s);

    s.on('player_joined', (data) => {
      setPlayers(data.players);
      if (data.count >= 2) setWaiting(false);
    });

    s.on('battle_start', (data) => {
      setPlayers(data.players);
      setWaiting(false);
    });

    s.on('question_ready', (data) => {
      setQuestion(data.question);
      setQuestionIndex(data.index);
      setAnswered(false);
      setLastResult(null);
    });

    s.on('answer_result', (data) => {
      setScores(data.scores);
      setLastResult(data);
    });

    s.on('battle_end', (data) => {
      setBattleEnded(true);
      setScores(data.scores);
      setWinner(data.winner);
    });

    return () => s.disconnect();
  }, [socketUrl]);

  const createRoom = () => {
    const id = Math.random().toString(36).substring(2, 8).toUpperCase();
    setRoomId(id);
    joinRoom(id);
  };

  const joinRoom = (id) => {
    if (!socket) return;
    socket.emit('join_room', { roomId: id || roomId, uuid, nickname: nickname || 'Player' });
    setJoined(true);
    setWaiting(true);
  };

  const submitAnswer = (answerIndex) => {
    if (!socket || answered) return;
    setAnswered(true);
    socket.emit('answer_submitted', { roomId, questionIndex, answer: answerIndex });
  };

  if (integrity < 40) {
    return (
      <div className="h-full flex items-center justify-center p-4">
        <div className="text-center">
          <span className="text-5xl mb-4 block">🛡️</span>
          <h2 className="text-xl font-bold mb-2" style={{ color: '#ef4444', fontFamily: "'JetBrains Mono', monospace" }}>
            Mental Shield Too Weak
          </h2>
          <p className="text-sm" style={{ color: '#475569' }}>
            System integrity below 40%. Fix core misconceptions to unlock Battle Mode.
          </p>
        </div>
      </div>
    );
  }

  if (!joined) {
    return (
      <div className="h-full flex items-center justify-center p-4">
        <div className="w-full max-w-sm space-y-4">
          <h1 className="text-2xl font-bold text-center" style={{ color: '#f1f5f9', fontFamily: "'JetBrains Mono', monospace" }}>
            ⚔️ Battle Mode
          </h1>
          <p className="text-sm text-center" style={{ color: '#475569' }}>
            2-player real-time quiz battle
          </p>

          <motion.button
            whileTap={{ scale: 0.98 }}
            onClick={createRoom}
            className="w-full py-4 rounded-2xl text-sm font-bold"
            style={{
              background: 'linear-gradient(135deg, #7c3aed, #6d28d9)',
              boxShadow: '0 4px 15px rgba(124, 58, 237, 0.4)',
              color: '#fff',
            }}
          >
            Create Room
          </motion.button>

          <div className="flex gap-2">
            <input
              type="text"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value.toUpperCase())}
              placeholder="Room Code"
              className="flex-1 px-4 py-3 rounded-xl text-sm outline-none text-center"
              style={{
                backgroundColor: '#111118',
                border: '1px solid rgba(255,255,255,0.08)',
                color: '#f1f5f9',
                fontFamily: "'JetBrains Mono', monospace",
              }}
            />
            <button
              onClick={() => joinRoom()}
              className="px-6 py-3 rounded-xl text-sm font-medium"
              style={{ background: 'rgba(6, 182, 212, 0.15)', color: '#06b6d4', border: '1px solid rgba(6, 182, 212, 0.2)' }}
            >
              Join
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (waiting) {
    return (
      <div className="h-full flex items-center justify-center p-4">
        <div className="text-center">
          <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 2, ease: 'linear' }} className="text-4xl mb-4 inline-block">
            ⚔️
          </motion.div>
          <h2 className="text-lg font-bold mb-2" style={{ color: '#f1f5f9', fontFamily: "'JetBrains Mono', monospace" }}>
            Room: {roomId}
          </h2>
          <p className="text-sm mb-1" style={{ color: '#475569' }}>Waiting for opponent...</p>
          <p className="text-xs" style={{ color: '#7c3aed' }}>Share this code with a friend</p>
        </div>
      </div>
    );
  }

  if (battleEnded) {
    const isWinner = winner === socket?.id;
    return (
      <div className="h-full flex items-center justify-center p-4">
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center">
          <span className="text-6xl mb-4 block">{isWinner ? '🏆' : '💀'}</span>
          <h2 className="text-2xl font-bold mb-2" style={{ color: isWinner ? '#fbbf24' : '#ef4444', fontFamily: "'JetBrains Mono', monospace" }}>
            {isWinner ? 'VICTORY!' : 'DEFEATED'}
          </h2>
          <div className="py-4">
            {Object.entries(scores).map(([id, score]) => (
              <div key={id} className="text-sm" style={{ color: '#94a3b8' }}>
                {id === socket?.id ? 'You' : 'Opponent'}: {score} points
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col items-center justify-center p-4">
      {/* Scores */}
      <div className="flex gap-8 mb-6">
        {players.map((p, i) => (
          <div key={p.id} className="text-center">
            <span className="text-sm" style={{ color: '#94a3b8' }}>{p.nickname || `Player ${i + 1}`}</span>
            <div className="text-2xl font-bold" style={{ color: '#a78bfa', fontFamily: "'JetBrains Mono', monospace" }}>
              {scores[p.id] || 0}
            </div>
          </div>
        ))}
      </div>

      {/* Question */}
      {question && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
          <p className="text-[10px] uppercase mb-2 text-center" style={{ color: '#475569' }}>
            Question {questionIndex + 1}
          </p>
          <p className="text-sm font-medium text-center mb-4" style={{ color: '#f1f5f9' }}>{question.q}</p>
          <div className="space-y-2">
            {question.options.map((opt, i) => (
              <button
                key={i}
                onClick={() => submitAnswer(i)}
                disabled={answered}
                className="w-full text-left p-3 rounded-lg text-sm transition-all"
                style={{
                  background: answered
                    ? i === question.correct ? 'rgba(16, 185, 129, 0.15)' : 'rgba(255,255,255,0.02)'
                    : 'rgba(255,255,255,0.04)',
                  border: `1px solid ${answered && i === question.correct ? 'rgba(16, 185, 129, 0.3)' : 'rgba(255,255,255,0.08)'}`,
                  color: '#f1f5f9',
                  opacity: answered ? 0.7 : 1,
                }}
              >
                {opt}
              </button>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
}
