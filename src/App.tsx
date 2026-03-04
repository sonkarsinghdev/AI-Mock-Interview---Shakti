import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  User, 
  Briefcase, 
  Send, 
  Bot, 
  CheckCircle, 
  AlertCircle, 
  RefreshCw,
  ChevronRight,
  MessageSquare,
  Award
} from 'lucide-react';
import { startInterview, Message, generateFeedback, generateFinalEvaluation, ChatMessage } from './services/gemini';

export default function App() {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [experience, setExperience] = useState('fresher');
  const [jobDescription, setJobDescription] = useState('');
  const [isStarted, setIsStarted] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [finalEvaluation, setFinalEvaluation] = useState<any>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [chatSession, setChatSession] = useState<any>(null);
  const [currentQuestion, setCurrentQuestion] = useState('');
  
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !role) return;

    setIsLoading(true);
    try {
      const session = await startInterview(name, role, experience, jobDescription);
      setChatSession(session);
      
      const response = await session.sendMessage({ message: "Let's begin the interview." });
      const initialText = response.text || "";
      
      setMessages([{
        id: Date.now().toString(),
        role: 'model',
        text: initialText
      }]);
      setCurrentQuestion(initialText);
      setIsStarted(true);
    } catch (error) {
      console.error("Failed to start interview:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading || !chatSession) return;

    const userMsg = input.trim();
    setInput('');
    const userMsgId = Date.now().toString();
    
    setMessages(prev => [...prev, {
      id: userMsgId,
      role: 'user',
      text: userMsg
    }]);

    setIsLoading(true);
    try {
      // 1. Get next question/response from AI
      const response = await chatSession.sendMessage({ message: userMsg });
      const aiText = response.text || "";

      // 2. Generate feedback for the user's answer in the background
      const feedback = await generateFeedback(role, currentQuestion, userMsg);

      // 3. Update messages with AI response and feedback for the user's message
      setMessages(prev => prev.map(m => 
        m.id === userMsgId ? { ...m, feedback } : m
      ));

      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: aiText
      }]);
      
      setCurrentQuestion(aiText);
    } catch (error) {
      console.error("Failed to send message:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEndSession = async () => {
    if (messages.length < 2) {
      window.location.reload();
      return;
    }

    setIsEvaluating(true);
    try {
      const evaluation = await generateFinalEvaluation(role, messages);
      setFinalEvaluation(evaluation);
      setIsFinished(true);
    } catch (error) {
      console.error("Failed to generate final evaluation:", error);
      window.location.reload();
    } finally {
      setIsEvaluating(false);
    }
  };

  if (isFinished && finalEvaluation) {
    const score = finalEvaluation.overall_score;
    let colorClass = 'text-emerald-600';
    let bgClass = 'bg-emerald-50';
    let borderClass = 'border-emerald-200';
    let label = 'Excellence Practice';

    if (score <= 2) {
      colorClass = 'text-red-600';
      bgClass = 'bg-red-50';
      borderClass = 'border-red-200';
      label = 'Poor Practice More';
    } else if (score <= 6) {
      colorClass = 'text-amber-600';
      bgClass = 'bg-amber-50';
      borderClass = 'border-amber-200';
      label = 'Average';
    }

    return (
      <div className="min-h-screen bg-[#F5F5F0] flex items-center justify-center p-4 font-sans">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md w-full bg-white rounded-[32px] shadow-xl p-8 border border-black/5 text-center"
        >
          <div className="w-20 h-20 bg-[#5A5A40] rounded-full flex items-center justify-center text-white mx-auto mb-6">
            <Award size={40} />
          </div>
          
          <h2 className="text-2xl font-bold text-[#1a1a1a] mb-2">Interview Complete!</h2>
          <p className="text-[#5A5A40]/60 mb-8">Here is your performance summary</p>

          <div className={`p-6 rounded-2xl border ${borderClass} ${bgClass} mb-8`}>
            <div className="text-5xl font-black mb-2 flex items-center justify-center gap-2">
              <span className={colorClass}>{score}</span>
              <span className="text-2xl text-[#5A5A40]/30">/ 10</span>
            </div>
            <p className={`font-bold uppercase tracking-widest text-xs ${colorClass}`}>
              {label}
            </p>
          </div>

          <div className="text-left space-y-4 mb-8">
            <div>
              <h4 className="text-[10px] font-bold uppercase tracking-widest text-[#5A5A40]/50 mb-1">Summary</h4>
              <p className="text-sm text-[#1a1a1a]/80 leading-relaxed">{finalEvaluation.summary}</p>
            </div>
            <div>
              <h4 className="text-[10px] font-bold uppercase tracking-widest text-[#5A5A40]/50 mb-1">Key Takeaway</h4>
              <p className="text-sm italic text-[#5A5A40] font-medium">"{finalEvaluation.key_takeaway}"</p>
            </div>
          </div>

          <button
            onClick={() => window.location.reload()}
            className="w-full bg-[#5A5A40] text-white py-4 rounded-xl font-medium flex items-center justify-center gap-2 hover:bg-[#4A4A30] transition-colors"
          >
            Ok Thanks
          </button>
        </motion.div>
      </div>
    );
  }

  if (!isStarted) {
    return (
      <div className="min-h-screen bg-[#F5F5F0] flex items-center justify-center p-4 font-sans">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-white rounded-[32px] shadow-xl p-8 border border-black/5"
        >
          <div className="flex items-center gap-3 mb-8">
            <div className="w-12 h-12 bg-[#5A5A40] rounded-2xl flex items-center justify-center text-white">
              <Bot size={28} />
            </div>
            <div>
              <h1 className="text-2xl font-semibold text-[#1a1a1a]">IntervAI</h1>
              <p className="text-sm text-[#5A5A40]/60">Master your next career move</p>
            </div>
          </div>

          <form onSubmit={handleStart} className="space-y-6">
            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-[#5A5A40]/70 flex items-center gap-2">
                <User size={14} /> Your Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Alex Johnson"
                className="w-full px-4 py-3 rounded-xl border border-black/10 focus:outline-none focus:ring-2 focus:ring-[#5A5A40]/20 transition-all"
                required
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-[#5A5A40]/70 flex items-center gap-2">
                <Briefcase size={14} /> Target Job Role
              </label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Senior Frontend Engineer"
                className="w-full px-4 py-3 rounded-xl border border-black/10 focus:outline-none focus:ring-2 focus:ring-[#5A5A40]/20 transition-all"
                required
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-[#5A5A40]/70 flex items-center gap-2">
                <Award size={14} /> Experience Level
              </label>
              <div className="flex gap-4">
                {['fresher', 'experienced'].map((level) => (
                  <label key={level} className="flex-1 cursor-pointer">
                    <input
                      type="radio"
                      name="experience"
                      value={level}
                      checked={experience === level}
                      onChange={(e) => setExperience(e.target.value)}
                      className="sr-only"
                    />
                    <div className={`text-center py-2 rounded-xl border transition-all text-sm capitalize ${
                      experience === level 
                        ? 'bg-[#5A5A40] text-white border-[#5A5A40]' 
                        : 'bg-white text-[#5A5A40] border-black/10 hover:border-[#5A5A40]/30'
                    }`}>
                      {level}
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-[#5A5A40]/70 flex items-center gap-2">
                <MessageSquare size={14} /> Job Description (Optional)
              </label>
              <textarea
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste the job description here for a more tailored interview..."
                className="w-full px-4 py-3 rounded-xl border border-black/10 focus:outline-none focus:ring-2 focus:ring-[#5A5A40]/20 transition-all min-h-[100px] text-sm resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-[#5A5A40] text-white py-4 rounded-xl font-medium flex items-center justify-center gap-2 hover:bg-[#4A4A30] transition-colors disabled:opacity-50"
            >
              {isLoading ? (
                <RefreshCw className="animate-spin" size={20} />
              ) : (
                <>Start Mock Interview <ChevronRight size={20} /></>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-[#5A5A40]/40 italic">
            "The best way to predict the future is to create it."
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F5F0] flex flex-col font-sans">
      {/* Header */}
      <header className="bg-white border-bottom border-black/5 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#5A5A40] rounded-xl flex items-center justify-center text-white">
            <Bot size={24} />
          </div>
          <div>
            <h2 className="font-semibold text-[#1a1a1a]">{role} Interview</h2>
            <p className="text-xs text-[#5A5A40]/60">Candidate: {name}</p>
          </div>
        </div>
        <button 
          onClick={handleEndSession}
          disabled={isEvaluating}
          className="text-xs font-medium text-[#5A5A40] hover:underline flex items-center gap-2"
        >
          {isEvaluating ? <RefreshCw className="animate-spin" size={14} /> : 'End Session'}
        </button>
      </header>

      {/* Chat Area */}
      <main 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6 max-w-4xl mx-auto w-full"
      >
        <AnimatePresence initial={false}>
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`max-w-[85%] ${msg.role === 'user' ? 'order-2' : ''}`}>
                <div className={`p-4 rounded-2xl ${
                  msg.role === 'user' 
                    ? 'bg-[#5A5A40] text-white rounded-tr-none' 
                    : 'bg-white text-[#1a1a1a] shadow-sm border border-black/5 rounded-tl-none'
                }`}>
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                </div>

                {/* AI Feedback for User Answer */}
                {msg.role === 'user' && msg.feedback && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="mt-3 bg-white rounded-xl border border-black/5 p-4 shadow-sm overflow-hidden"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[#5A5A40]/50 flex items-center gap-1">
                        <Award size={12} /> Real-time Feedback
                      </span>
                      <div className="flex items-center gap-1">
                        <span className="text-sm font-bold text-[#5A5A40]">{msg.feedback.score}/10</span>
                      </div>
                    </div>
                    
                    <div className="space-y-3">
                      <div>
                        <p className="text-[10px] font-bold text-emerald-600 uppercase mb-1 flex items-center gap-1">
                          <CheckCircle size={10} /> Strengths
                        </p>
                        <ul className="text-xs text-[#1a1a1a]/70 space-y-1">
                          {msg.feedback.strengths.map((s: string, i: number) => (
                            <li key={i}>• {s}</li>
                          ))}
                        </ul>
                      </div>
                      
                      <div>
                        <p className="text-[10px] font-bold text-amber-600 uppercase mb-1 flex items-center gap-1">
                          <AlertCircle size={10} /> Areas to Improve
                        </p>
                        <ul className="text-xs text-[#1a1a1a]/70 space-y-1">
                          {msg.feedback.weaknesses.map((w: string, i: number) => (
                            <li key={i}>• {w}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="pt-2 border-t border-black/5">
                        <p className="text-[10px] font-bold text-[#5A5A40] uppercase mb-1">Pro Tip: Try saying...</p>
                        <p className="text-xs italic text-[#1a1a1a]/60 line-clamp-2 hover:line-clamp-none transition-all cursor-pointer">
                          "{msg.feedback.improved_answer}"
                        </p>
                      </div>
                    </div>
                  </motion.div>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        
        {isLoading && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex justify-start"
          >
            <div className="bg-white p-4 rounded-2xl rounded-tl-none border border-black/5 shadow-sm">
              <div className="flex gap-1">
                <span className="w-1.5 h-1.5 bg-[#5A5A40]/40 rounded-full animate-bounce" />
                <span className="w-1.5 h-1.5 bg-[#5A5A40]/40 rounded-full animate-bounce [animation-delay:0.2s]" />
                <span className="w-1.5 h-1.5 bg-[#5A5A40]/40 rounded-full animate-bounce [animation-delay:0.4s]" />
              </div>
            </div>
          </motion.div>
        )}
      </main>

      {/* Input Area */}
      <footer className="bg-white border-t border-black/5 p-4 md:p-6">
        <form onSubmit={handleSend} className="max-w-4xl mx-auto flex gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isLoading}
            placeholder="Type your answer here..."
            className="flex-1 px-4 py-3 rounded-xl border border-black/10 focus:outline-none focus:ring-2 focus:ring-[#5A5A40]/20 transition-all disabled:bg-gray-50"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="bg-[#5A5A40] text-white w-12 h-12 rounded-xl flex items-center justify-center hover:bg-[#4A4A30] transition-colors disabled:opacity-50"
          >
            <Send size={20} />
          </button>
        </form>
        <p className="text-[10px] text-center mt-3 text-[#5A5A40]/40 uppercase tracking-widest font-medium">
          Powered by Gemini AI • Professional Mock Interview
        </p>
      </footer>
    </div>
  );
}
