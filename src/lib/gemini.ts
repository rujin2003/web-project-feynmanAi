import { supabase } from '@/integrations/supabase/client';

export interface GeminiResponse {
  response: string;
  visualization: {
    type: 'graph' | 'circuit';
    functions?: string[];
    title?: string;
    description?: string;
  } | null;
}

export const askGemini = async (
  question: string,
  subject: 'mathematics' | 'physics',
  history: { role: string; content: string }[] = []
): Promise<GeminiResponse> => {
  const { data, error } = await supabase.functions.invoke('gemini-chat', {
    body: { question, subject, history },
  });

  if (error) {
    throw new Error(`Gemini request failed: ${error.message}`);
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return data as GeminiResponse;
};
