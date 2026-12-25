import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Volume2, VolumeX, Sliders, X, Bot, Mic, MicOff, Send, CheckCircle2, RotateCcw } from 'lucide-react';

export default function AiAssistantModal({
  ui,
  isDark,
  aiOpen,
  setAiOpen,
  isListening,
  isSpeaking,
  isThinking = false,
  stopSpeaking,
  voicePref,
  setVoicePref,
  showWakeSettings,
  setShowWakeSettings,
  wakeDraft,
  setWakeDraft,
  saveWakePhrase,
  messages,
  speakText,
  handleAIActionClick,
  onResetChat,
  chatEndRef,
  processAICommand,
  aiInput,
  setAiInput,
  handleSendAI,
  toggleVoiceListen,
}) {
  return (
    <AnimatePresence>
      {aiOpen && (
        <motion.div
          key="ai-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-5 bg-black/65 backdrop-blur-lg"
          onClick={() => {
            stopSpeaking();
            setAiOpen(false);
          }}
        >
          <motion.div
            key="ai-sheet"
            initial={{ y: 56, opacity: 0, scale: 0.97 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 56, opacity: 0, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 370, damping: 32 }}
            className={`w-full sm:max-w-[460px] h-[88dvh] sm:h-[680px] sm:max-h-[90dvh] rounded-t-[30px] sm:rounded-[30px] border flex flex-col overflow-hidden shadow-[0_32px_90px_-18px_rgba(99,102,241,0.55)] relative pb-safe sm:pb-0 ${
              isDark ? 'bg-[#0a0d18]/95 border-white/10 text-slate-100' : 'bg-white/95 border-slate-200 text-slate-900'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-72 h-44 rounded-full blur-[80px] bg-gradient-to-r from-indigo-500/35 via-violet-500/30 to-fuchsia-500/25" />

            {/* Mobile grab bar */}
            <div className="sm:hidden flex justify-center pt-2 pb-0.5 shrink-0 relative z-10">
              <div className="w-10 h-1 rounded-full bg-slate-400/40" />
            </div>

            {/* Header */}
            <div className={`relative z-10 px-4 sm:px-5 py-3 border-b flex items-center justify-between gap-2 ${isDark ? 'border-white/[0.07] bg-white/[0.02]' : 'border-slate-200/80 bg-slate-50/70'}`}>
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`relative w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-lg shrink-0 ${
                    isListening
                      ? 'bg-gradient-to-br from-rose-500 to-fuchsia-600 animate-pulse'
                      : isSpeaking
                      ? 'bg-gradient-to-br from-emerald-500 to-cyan-500'
                      : 'bg-gradient-to-br from-indigo-500 via-violet-600 to-fuchsia-500'
                  }`}
                >
                  <Sparkles className="w-5 h-5" />
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 ${isDark ? 'border-[#0a0d18]' : 'border-white'} ${
                      isListening ? 'bg-rose-400' : 'bg-emerald-400'
                    }`}
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-extrabold tracking-tight truncate">LockIn AI</h3>
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/25">
                      Assistant
                    </span>
                  </div>
                  <p className={`text-[11px] truncate ${ui.textMuted}`}>
                    {isListening
                      ? 'Listening...'
                      : isSpeaking
                      ? 'Speaking...'
                      : isThinking
                      ? 'Thinking...'
                      : 'Habits, Tasks, Challenges & Progress'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {onResetChat && (
                  <button
                    type="button"
                    onClick={onResetChat}
                    title="Start new conversation"
                    className={`w-8 h-8 rounded-xl border flex items-center justify-center transition ${ui.cardSoft}`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (isSpeaking) stopSpeaking();
                    setVoicePref((p) => ({ ...p, autoSpeak: !p.autoSpeak }));
                  }}
                  title={voicePref.autoSpeak ? 'Mute AI voice' : 'Unmute AI voice'}
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all ${ui.cardSoft}`}
                >
                  {voicePref.autoSpeak ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
                </button>
                <button
                  type="button"
                  onClick={() => setShowWakeSettings((v) => !v)}
                  title="Voice & wake word settings"
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all ${
                    showWakeSettings ? 'bg-indigo-600 text-white border-indigo-500' : `${ui.cardSoft} ${ui.textMuted}`
                  }`}
                >
                  <Sliders className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    setAiOpen(false);
                  }}
                  aria-label="Close AI Chat"
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center ${ui.cardSoft} ${ui.textMuted} hover:text-rose-400`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Collapsible Voice & Wake Settings Drawer */}
            <AnimatePresence initial={false}>
              {showWakeSettings && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className={`relative z-10 overflow-hidden px-4 border-b ${isDark ? 'bg-white/[0.03] border-white/[0.07]' : 'bg-indigo-50/50 border-slate-200'}`}
                >
                  <div className="py-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className={`inline-flex p-0.5 rounded-full border ${ui.cardSoft}`}>
                        <button
                          type="button"
                          onClick={() => setVoicePref((p) => ({ ...p, gender: 'female' }))}
                          className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all ${
                            voicePref.gender === 'female' ? 'bg-fuchsia-600 text-white' : ui.textMuted
                          }`}
                        >
                          ♀ Female
                        </button>
                        <button
                          type="button"
                          onClick={() => setVoicePref((p) => ({ ...p, gender: 'male' }))}
                          className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all ${
                            voicePref.gender === 'male' ? 'bg-indigo-600 text-white' : ui.textMuted
                          }`}
                        >
                          ♂ Male
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setVoicePref((p) => ({ ...p, wakeEnabled: !p.wakeEnabled }))}
                        className={`px-3 py-1 rounded-full border text-[11px] font-bold flex items-center gap-1.5 ${
                          voicePref.wakeEnabled ? 'bg-emerald-500/15 text-emerald-400 border-emerald-400/35' : `${ui.cardSoft} ${ui.textMuted}`
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${voicePref.wakeEnabled ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'}`} />
                        {voicePref.wakeEnabled ? 'Wake Word ON' : 'Wake Word OFF'}
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={wakeDraft}
                        onChange={(e) => setWakeDraft(e.target.value)}
                        placeholder="Wake word (e.g., hey lockin)"
                        className={`flex-1 h-9 px-3 rounded-xl border text-base sm:text-xs font-semibold focus:outline-none ${ui.input}`}
                      />
                      <button type="button" onClick={saveWakePhrase} className="h-9 px-3.5 rounded-xl bg-indigo-600 text-white text-xs font-bold">
                        Save
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Messages */}
            <div className="relative z-10 flex-1 overflow-y-auto px-4 py-4 space-y-3">
              {messages.map((m) => (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div className={`flex items-end gap-2 max-w-[90%] ${m.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                    {m.role === 'assistant' && (
                      <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shrink-0 mb-1 shadow-sm">
                        <Bot className="w-3.5 h-3.5" />
                      </div>
                    )}
                    <div
                      className={`rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-sm ${
                        m.role === 'user'
                          ? 'bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white rounded-br-md'
                          : isDark
                          ? 'bg-white/[0.07] border border-white/10 text-slate-100 rounded-bl-md'
                          : 'bg-slate-100 border border-slate-200/80 text-slate-800 rounded-bl-md'
                      }`}
                    >
                      {m.role === 'assistant' && m.actionBadge && (
                        <div className="mb-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/25">
                          <CheckCircle2 className="w-3 h-3 shrink-0" />
                          <span>{m.actionBadge}</span>
                        </div>
                      )}
                      <p className="whitespace-pre-line">{m.text}</p>
                      <div className="mt-1.5 flex items-center justify-between gap-3 text-[10px] opacity-65">
                        <span>{m.time}</span>
                        {m.role === 'assistant' && (
                          <button type="button" onClick={() => speakText(m.text)} className="hover:opacity-100 font-bold flex items-center gap-0.5">
                            <Volume2 className="w-3 h-3" /> Listen
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {Array.isArray(m.actions) && m.actions.length > 0 && (
                    <div className="mt-2 ml-8 flex flex-wrap gap-1.5 max-w-[85%]">
                      {m.actions.map((act, idx) => (
                        <motion.button
                          key={idx}
                          type="button"
                          disabled={isThinking}
                          initial={{ opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: idx * 0.04 }}
                          whileTap={{ scale: 0.93 }}
                          onClick={() => handleAIActionClick(act)}
                          className={`px-3.5 py-2 rounded-full text-xs font-bold transition-all disabled:opacity-50 ${
                            act.style === 'primary'
                              ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/25'
                              : act.style === 'ghost'
                              ? `${ui.textMuted} border ${ui.border} hover:text-rose-400`
                              : 'bg-indigo-500/15 text-indigo-400 border border-indigo-400/35 hover:bg-indigo-500/25'
                          }`}
                        >
                          {act.label}
                        </motion.button>
                      ))}
                    </div>
                  )}
                </motion.div>
              ))}

              {/* Animated typing indicator dots */}
              {isThinking && (
                <div className="flex items-center gap-2 ml-8 py-1">
                  <div className={`px-3 py-2 rounded-2xl border flex items-center gap-1.5 ${ui.cardSoft}`}>
                    {[0, 1, 2].map((dot) => (
                      <motion.span
                        key={dot}
                        animate={{ y: [0, -4, 0], opacity: [0.4, 1, 0.4] }}
                        transition={{ duration: 0.8, repeat: Infinity, delay: dot * 0.16 }}
                        className="w-1.5 h-1.5 rounded-full bg-indigo-400"
                      />
                    ))}
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            {/* Quick-Suggestion Chips (snap-x horizontal scroll) */}
            <div className={`relative z-10 px-4 pt-2 pb-1 flex gap-1.5 overflow-x-auto snap-x no-scrollbar border-t ${isDark ? 'border-white/[0.06]' : 'border-slate-200/70'}`}>
              {[
                'Show my progress',
                'Add a morning habit at 8 AM',
                'Add a Work task today',
                'Create a 7-day challenge',
                'Open Habit Grid',
              ].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={isThinking}
                  onClick={() => processAICommand(chip)}
                  className={`snap-start shrink-0 px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-all hover:border-indigo-400 hover:text-indigo-400 disabled:opacity-50 ${ui.cardSoft}`}
                >
                  {chip}
                </button>
              ))}
            </div>

            {/* Floating Pill Composer with Concentric Pulsing Mic Rings */}
            <form onSubmit={handleSendAI} className="relative z-10 p-3 sm:p-4 flex items-center gap-2">
              <div className="relative shrink-0">
                {isListening && (
                  <>
                    <motion.span
                      animate={{ scale: [1, 1.55], opacity: [0.55, 0] }}
                      transition={{ duration: 1.3, repeat: Infinity, ease: 'easeOut' }}
                      className="pointer-events-none absolute inset-0 rounded-full bg-rose-500"
                    />
                    <motion.span
                      animate={{ scale: [1, 1.9], opacity: [0.35, 0] }}
                      transition={{ duration: 1.3, repeat: Infinity, delay: 0.4, ease: 'easeOut' }}
                      className="pointer-events-none absolute inset-0 rounded-full bg-rose-400"
                    />
                  </>
                )}
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={toggleVoiceListen}
                  aria-label="Speak command"
                  className={`relative z-10 w-11 h-11 rounded-full flex items-center justify-center transition-all shadow-md ${
                    isListening
                      ? 'bg-rose-500 text-white'
                      : isDark
                      ? 'bg-white/10 text-indigo-300 hover:bg-white/15 border border-white/10'
                      : 'bg-slate-100 text-indigo-600 hover:bg-slate-200 border border-slate-200'
                  }`}
                >
                  {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </motion.button>
              </div>
              <input
                type="text"
                value={aiInput}
                disabled={isThinking}
                onChange={(e) => setAiInput(e.target.value)}
                placeholder={isThinking ? 'Thinking...' : 'Ask LockIn AI to add a habit, task, challenge, or check progress...'}
                className={`flex-1 h-11 px-4 rounded-full border text-base sm:text-sm font-medium focus:outline-none focus:border-indigo-500 disabled:opacity-60 ${ui.input}`}
              />
              <motion.button
                type="submit"
                disabled={isThinking || !aiInput.trim()}
                whileTap={{ scale: 0.9 }}
                aria-label="Send command"
                className="w-11 h-11 rounded-full bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white flex items-center justify-center shrink-0 shadow-lg shadow-indigo-500/30 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </motion.button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
