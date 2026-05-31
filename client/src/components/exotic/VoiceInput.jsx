import { motion } from 'framer-motion';
import useVoiceInput from '../../hooks/useVoiceInput';

export default function VoiceInput({ onTranscript }) {
  const { isListening, fullTranscript, supported, startListening, stopListening } = useVoiceInput();

  if (!supported) return null;

  return (
    <div className="relative">
      <motion.button
        onClick={isListening ? stopListening : startListening}
        whileTap={{ scale: 0.95 }}
        className="relative w-12 h-12 rounded-full flex items-center justify-center transition-all"
        style={{
          background: isListening
            ? 'linear-gradient(135deg, #ef4444, #dc2626)'
            : 'linear-gradient(135deg, #06b6d4, #0891b2)',
          boxShadow: isListening
            ? '0 0 20px rgba(239, 68, 68, 0.4)'
            : '0 0 15px rgba(6, 182, 212, 0.3)',
        }}
      >
        {isListening ? (
          <motion.div
            className="absolute inset-0 rounded-full"
            style={{ border: '2px solid rgba(239, 68, 68, 0.5)' }}
            animate={{ scale: [1, 1.3, 1], opacity: [1, 0.3, 1] }}
            transition={{ repeat: Infinity, duration: 1.5 }}
          />
        ) : null}
        <span className="text-lg">{isListening ? '⏹' : '🎙'}</span>
      </motion.button>

      {isListening && (
        <motion.div
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-2 flex items-center gap-1"
        >
          {[...Array(5)].map((_, i) => (
            <motion.div
              key={i}
              className="w-1 rounded-full"
              style={{ backgroundColor: '#06b6d4' }}
              animate={{ height: [8, 20, 8] }}
              transition={{ repeat: Infinity, duration: 0.5, delay: i * 0.1 }}
            />
          ))}
          <span className="text-[10px] ml-2" style={{ color: '#06b6d4' }}>Listening...</span>
        </motion.div>
      )}

      {fullTranscript && !isListening && (
        <button
          onClick={() => onTranscript?.(fullTranscript)}
          className="mt-2 text-xs px-3 py-1.5 rounded-lg"
          style={{ background: 'rgba(6, 182, 212, 0.1)', color: '#06b6d4', border: '1px solid rgba(6, 182, 212, 0.2)' }}
        >
          Use transcript →
        </button>
      )}
    </div>
  );
}
