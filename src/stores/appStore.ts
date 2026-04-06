import { create } from 'zustand';

export type AppMode = 'chat' | 'math' | 'physics' | 'electrical' | 'graphs';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  // For combined text+video responses
  videoUrl?: string;
  isVideoLoading?: boolean;
  videoError?: boolean;
}

interface AppStore {
  mode: AppMode;
  isTransitioning: boolean;
  messages: Message[];
  isTyping: boolean;
  showWelcome: boolean;
  initialMode: AppMode | null;
  
  setMode: (mode: AppMode) => void;
  setTransitioning: (isTransitioning: boolean) => void;
  addMessage: (message: Omit<Message, 'id' | 'timestamp'>) => string;
  updateMessage: (id: string, updates: Partial<Message>) => void;
  clearMessages: () => void;
  setIsTyping: (isTyping: boolean) => void;
  setShowWelcome: (show: boolean) => void;
  setInitialMode: (mode: AppMode | null) => void;
}

const getInitialMode = (): AppMode => {
  try {
    const savedPreference = localStorage.getItem('selectedQuestionType');
    if (savedPreference === 'math' || savedPreference === 'physics') {
      return savedPreference;
    }
  } catch (e) {
    // localStorage not available
  }
  return 'math';
};

const CHAT_HISTORY_KEY = 'feynman_chat_history';

const loadChatHistory = (): Message[] => {
  try {
    const saved = localStorage.getItem(CHAT_HISTORY_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      return parsed.map((m: any) => ({ ...m, timestamp: new Date(m.timestamp) }));
    }
  } catch { /* ignore */ }
  return [];
};

const saveChatHistory = (messages: Message[]) => {
  try {
    localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(messages));
  } catch { /* ignore */ }
};

export const useAppStore = create<AppStore>((set) => ({
  mode: getInitialMode(),
  isTransitioning: false,
  messages: loadChatHistory(),
  isTyping: false,
  showWelcome: true,
  initialMode: null,

  setMode: (mode) => set({ mode }),
  
  setTransitioning: (isTransitioning) => set({ isTransitioning }),
  
  addMessage: (message) => {
    const newMessage: Message = {
      ...message,
      id: `msg-${Date.now()}`,
      timestamp: new Date(),
    };
    set((state) => {
      const updated = [...state.messages, newMessage];
      saveChatHistory(updated);
      return { messages: updated };
    });
    return newMessage.id;
  },

  updateMessage: (id, updates) => {
    set((state) => {
      const updated = state.messages.map((msg) =>
        msg.id === id ? { ...msg, ...updates } : msg
      );
      saveChatHistory(updated);
      return { messages: updated };
    });
  },
  
  clearMessages: () => {
    saveChatHistory([]);
    set({ messages: [] });
  },
  
  setIsTyping: (isTyping) => set({ isTyping }),
  
  setShowWelcome: (show) => set({ showWelcome: show }),
  
  setInitialMode: (mode) => set({ initialMode: mode }),
}));
