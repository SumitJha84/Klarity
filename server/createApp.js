const express = require('express');
const mongoose = require('mongoose');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');
const { expressCorsOptions, socketIoCorsOrigin } = require('./lib/corsConfig');
const { connectDB } = require('./lib/db');

/**
 * Builds HTTP app + Socket.io (Battle Mode). Used by `index.js` (listen) and Vercel `api/index.js`.
 * @returns {{ app: import('express').Express, server: import('http').Server, io: import('socket.io').Server }}
 */
function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  const server = http.createServer(app);
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      const p = err.port ?? process.env.PORT ?? 5001;
      console.error(
        `\n❌ Port ${p} is already in use (another API server?). Stop it first, e.g.:\n   lsof -ti :${p} | xargs kill -9\n   Or set PORT=5002 in repo root .env (Vite uses PORT for proxy — see client/vite.config.js).\n`
      );
    }
  });

  const io = new Server(server, {
    cors: { origin: socketIoCorsOrigin(), methods: ['GET', 'POST', 'PATCH'] },
  });

  app.use(cors(expressCorsOptions()));
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (req, res) => {
    res.json({
      ok: true,
      mongo: mongoose.connection.readyState === 1,
      vercel: Boolean(process.env.VERCEL),
    });
  });

  app.get('/app/health', (_req, res) => {
    res.status(200).json({
      hint: 'Use /api/health for this API.',
      health: '/api/health',
    });
  });

  app.get('/favicon.ico', (_req, res) => res.status(204).end());

  app.get('/', (_req, res) => {
    res.status(200).json({
      ok: true,
      service: 'kdg-api',
      health: '/api/health',
    });
  });

  /** Real API routes need Mongo; cheap paths above skip this. */
  app.use(async (req, res, next) => {
    if (req.method === 'OPTIONS') {
      next();
      return;
    }
    try {
      await connectDB();
      next();
    } catch (err) {
      console.error('MongoDB connect failed:', err);
      if (!res.headersSent) {
        res.status(503).json({ error: 'Database unavailable', detail: String(err.message || err) });
      }
    }
  });

  app.use('/api/upload', require('./routes/upload'));
  app.use('/api/graph', require('./routes/graph'));
  app.use('/api/gamify', require('./routes/gamify'));
  app.use('/api/challenge', require('./routes/challenge'));
  app.use('/api/leaderboard', require('./routes/leaderboard'));
  app.use('/api/exam', require('./routes/exam'));
  app.use('/api/export', require('./routes/export'));
  app.use('/api/journey/export-pack', require('./routes/journeyExportPack'));
  app.use('/api/journey', require('./routes/journey'));
  app.use('/api/graft', require('./routes/graft'));

  const { gatewayAsk, interceptJournalTrigger, deepReasonAsk } = require('./services/claudeService');
  const { enrichNodesWithFragility } = require('./services/fragilityService');
  const Node = require('./models/Node');
  const JournalEntry = require('./models/JournalEntry');

  app.post('/api/ask', async (req, res) => {
    try {
      const { journeyId, question } = req.body;
      if (!journeyId) return res.status(400).json({ error: 'journeyId required' });

      const rawNodes = await Node.find({ journey_id: journeyId });
      const nodes = enrichNodesWithFragility(rawNodes);

      const questionLower = question.toLowerCase();
      const mentionedThinIce = nodes.find(
        (n) =>
          n.status === 'fixed' &&
          n.fragility_label === 'thin_ice' &&
          questionLower.includes(n.concept.toLowerCase())
      );

      if (mentionedThinIce) {
        const journalEntries = await JournalEntry.find({
          journey_id: journeyId,
          concepts: { $in: [mentionedThinIce.concept] },
        })
          .sort({ created_at: -1 })
          .limit(5);

        const deepResult = await deepReasonAsk(question, nodes, journalEntries);

        return res.json({
          answer: deepResult.answer,
          mode: 'deep',
          root_cause: deepResult.root_cause || null,
          graph_updates: deepResult.graph_updates || [],
          source_entries: deepResult.source_entries || [],
          fetched_concept: mentionedThinIce.concept,
          forced_reason: 'thin_ice',
          fragility_score: mentionedThinIce.fragility_score,
        });
      }

      const gatewayResponse = await gatewayAsk(question, nodes);
      const triggeredConcept = interceptJournalTrigger(gatewayResponse);

      if (!triggeredConcept) {
        return res.json({ answer: gatewayResponse, mode: 'standard' });
      }

      const journalEntries = await JournalEntry.find({
        journey_id: journeyId,
        concepts: { $in: [triggeredConcept] },
      })
        .sort({ created_at: -1 })
        .limit(5);

      const deepResult = await deepReasonAsk(question, nodes, journalEntries);

      return res.json({
        answer: deepResult.answer,
        mode: 'deep',
        root_cause: deepResult.root_cause || null,
        graph_updates: deepResult.graph_updates || [],
        source_entries: deepResult.source_entries || [],
        fetched_concept: triggeredConcept,
      });
    } catch (err) {
      console.error('Ask AI error:', err);
      res.status(500).json({ error: err.message });
    }
  });

  const battleRooms = new Map();

  io.on('connection', (socket) => {
    console.log('Player connected:', socket.id);

    socket.on('join_room', ({ roomId, uuid, nickname }) => {
      socket.join(roomId);
      if (!battleRooms.has(roomId)) {
        battleRooms.set(roomId, {
          players: [],
          questions: [],
          currentQ: 0,
          scores: {},
        });
      }

      const room = battleRooms.get(roomId);
      room.players.push({ id: socket.id, uuid, nickname: nickname || 'Anonymous' });
      room.scores[socket.id] = 0;

      io.to(roomId).emit('player_joined', {
        players: room.players,
        count: room.players.length,
      });

      if (room.players.length === 2) {
        io.to(roomId).emit('battle_start', { players: room.players });
        setTimeout(() => {
          sendNextQuestion(roomId, io, battleRooms);
        }, 2000);
      }
    });

    socket.on('answer_submitted', ({ roomId, questionIndex, answer }) => {
      const room = battleRooms.get(roomId);
      if (!room || !room.questions[questionIndex]) return;

      const q = room.questions[questionIndex];
      const correct = answer === q.correct;
      if (correct) room.scores[socket.id] = (room.scores[socket.id] || 0) + 1;

      io.to(roomId).emit('answer_result', {
        playerId: socket.id,
        correct,
        scores: room.scores,
      });

      if (questionIndex + 1 < room.questions.length) {
        setTimeout(() => {
          room.currentQ = questionIndex + 1;
          io.to(roomId).emit('question_ready', {
            question: room.questions[room.currentQ],
            index: room.currentQ,
            total: room.questions.length,
          });
        }, 2000);
      } else {
        const winner = Object.entries(room.scores).sort(([, a], [, b]) => b - a)[0];
        io.to(roomId).emit('battle_end', {
          scores: room.scores,
          winner: winner[0],
          players: room.players,
        });
        battleRooms.delete(roomId);
      }
    });

    socket.on('disconnect', () => {
      console.log('Player disconnected:', socket.id);
      for (const [roomId, room] of battleRooms) {
        room.players = room.players.filter((p) => p.id !== socket.id);
        if (room.players.length === 0) battleRooms.delete(roomId);
        else io.to(roomId).emit('player_left', { players: room.players });
      }
    });
  });

  return { app, server, io };
}

function sendNextQuestion(roomId, io, battleRooms) {
  const room = battleRooms.get(roomId);
  if (!room) return;

  const battleQuestions = [
    {
      q: "Newton's Third Law states that:",
      options: [
        'A) F = ma',
        'B) Every action has an equal and opposite reaction',
        'C) Objects at rest stay at rest',
        'D) Energy is conserved',
      ],
      correct: 1,
    },
    {
      q: 'The derivative of sin(x) is:',
      options: ['A) -cos(x)', 'B) cos(x)', 'C) tan(x)', 'D) -sin(x)'],
      correct: 1,
    },
    {
      q: 'Momentum is:',
      options: [
        'A) mass × acceleration',
        'B) force × time',
        'C) mass × velocity',
        'D) energy × time',
      ],
      correct: 2,
    },
    {
      q: 'Covalent bonds involve:',
      options: [
        'A) Transfer of electrons',
        'B) Sharing of electrons',
        'C) Loss of protons',
        'D) Gain of neutrons',
      ],
      correct: 1,
    },
    {
      q: 'The integral of 1/x is:',
      options: ['A) x²/2', 'B) ln|x| + C', 'C) 1/x² + C', 'D) e^x + C'],
      correct: 1,
    },
  ];

  room.questions = battleQuestions;
  io.to(roomId).emit('question_ready', {
    question: battleQuestions[0],
    index: 0,
    total: battleQuestions.length,
  });
}

module.exports = createApp;
