import { GoogleGenAI, Type } from "@google/genai";

const getAI = () => {
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });
};

export interface Message {
  role: 'user' | 'model' | 'system';
  text: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  feedback?: any;
}

export const startInterview = async (name: string, role: string, experience: string, jobDescription?: string) => {
  const ai = getAI();
  const systemInstruction = `
    You are an expert technical interviewer for the position of ${role}.
    The candidate, ${name}, is applying as a ${experience} level professional.
    ${jobDescription ? `Here is the Job Description for context: ${jobDescription}` : ''}
    
    Your goal is to conduct a professional, realistic mock interview.
    
    Rules:
    1. Start by welcoming the candidate and asking the first interview question suitable for a ${experience} level.
    2. Ask one question at a time.
    3. After the candidate answers, provide brief, constructive feedback on their answer (what was good, what could be improved).
    4. Then, ask the next logical question based on their previous answer, the job role, and the provided job description if applicable.
    5. Keep the tone professional but encouraging.
    6. After 5-6 questions, wrap up the interview and provide a summary of their performance.
  `;

  const chat = ai.chats.create({
    model: "gemini-3-flash-preview",
    config: {
      systemInstruction,
    },
  });

  return chat;
};

export const generateFeedback = async (role: string, question: string, answer: string) => {
  const ai = getAI();
  const prompt = `
    Job Role: ${role}
    Interview Question: ${question}
    Candidate's Answer: ${answer}
    
    Provide a detailed evaluation of this specific answer. 
    Return a JSON object with:
    - score (1-10)
    - strengths (array of strings)
    - weaknesses (array of strings)
    - improved_answer (a better version of the answer)
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          score: { type: Type.NUMBER },
          strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
          weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
          improved_answer: { type: Type.STRING },
        },
        required: ["score", "strengths", "weaknesses", "improved_answer"],
      },
    },
  });

  return JSON.parse(response.text || "{}");
};

export const generateFinalEvaluation = async (role: string, messages: ChatMessage[]) => {
  const ai = getAI();
  const conversation = messages.map(m => `${m.role === 'user' ? 'Candidate' : 'Interviewer'}: ${m.text}`).join('\n');
  
  const prompt = `
    Job Role: ${role}
    Full Interview Conversation:
    ${conversation}
    
    Provide a final overall evaluation of the candidate's performance in this mock interview.
    Return a JSON object with:
    - overall_score (a number from 0 to 10)
    - summary (a brief 2-3 sentence summary of the performance)
    - key_takeaway (one main piece of advice for the candidate)
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          overall_score: { type: Type.NUMBER },
          summary: { type: Type.STRING },
          key_takeaway: { type: Type.STRING },
        },
        required: ["overall_score", "summary", "key_takeaway"],
      },
    },
  });

  return JSON.parse(response.text || "{}");
};
