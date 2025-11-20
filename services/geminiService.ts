import { GoogleGenAI } from "@google/genai";
import { FoodAnalysis } from '../types';

// TOGGLE THIS TO TRUE TO USE THE PYTHON BACKEND
const USE_BACKEND = true; 
const BACKEND_URL = 'http://localhost:5000/api';

const apiKey = process.env.API_KEY;
// Client-side SDK instance (fallback or dev mode)
const ai = new GoogleGenAI({ apiKey: apiKey || '' });

/**
 * Generate a response from the AI model (Chat)
 */
export const generateHealthResponse = async (
  message: string, 
  context: string, 
  image?: string
): Promise<string> => {
  try {
    if (USE_BACKEND) {
      const response = await fetch(`${BACKEND_URL}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, context, image })
      });
      const data = await response.json();
      if (data.error) throw new Error(data.error);
      return data.text;
    } else {
      // Client-side Fallback
      const modelId = 'gemini-2.5-flash';
      let contents: any = { parts: [] };
      
      if (context) {
         contents.parts.push({ text: `System: ${context}` });
      }
      
      if (image) {
        const base64Data = image.split(',')[1];
        contents.parts.push({
            inlineData: {
                mimeType: 'image/jpeg',
                data: base64Data
            }
        });
      }
      
      contents.parts.push({ text: message });

      const response = await ai.models.generateContent({
        model: modelId,
        contents: contents
      });
      return response.text || "Sorry, I couldn't generate a response.";
    }
  } catch (error) {
    console.error("AI Chat Error:", error);
    return "I'm having trouble connecting to my brain right now. Please try again later.";
  }
};

/**
 * Analyze a food image for nutritional info
 */
export const analyzeFoodImage = async (image: string): Promise<FoodAnalysis | null> => {
  try {
    if (USE_BACKEND) {
      const response = await fetch(`${BACKEND_URL}/analyze-food`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image })
      });
      const data = await response.json();
      
      // Double decoding might be needed if the server returns a stringified JSON
      const parsedData = typeof data === 'string' ? JSON.parse(data) : data;
      if (parsedData.error) throw new Error(parsedData.error);
      
      return parsedData as FoodAnalysis;
    } else {
       // Client Side Fallback
       const base64Data = image.split(',')[1];
       const prompt = `Analyze this food image and provide nutritional information.
        Return ONLY a raw JSON object with this structure:
        {
          "foodName": "string",
          "calories": number,
          "protein": number (grams),
          "carbs": number (grams),
          "fats": number (grams),
          "healthy": boolean,
          "advice": "string (brief nutritional advice)"
        }`;

       const response = await ai.models.generateContent({
           model: 'gemini-2.5-flash',
           contents: {
               parts: [
                   { text: prompt },
                   { inlineData: { mimeType: 'image/jpeg', data: base64Data } }
               ]
           },
           config: { responseMimeType: 'application/json' }
       });
       
       const text = response.text;
       return text ? JSON.parse(text) : null;
    }
  } catch (error) {
    console.error("Food Analysis Error:", error);
    return null;
  }
};

/**
 * Predict water intake needs
 */
export const predictWaterNeeds = async (
  weather: string, 
  activity: string, 
  weight: number
): Promise<number> => {
  try {
    if (USE_BACKEND) {
      const response = await fetch(`${BACKEND_URL}/predict-water`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ weather, activity, weight })
      });
      const data = await response.json();
      const parsedData = typeof data === 'string' ? JSON.parse(data) : data;
      return parsedData.water_needs || 2500;
    } else {
        // Client Side Fallback
        const prompt = `Calculate daily water intake goal (in ml) for:
        Weight: ${weight}kg
        Activity Level: ${activity}
        Weather: ${weather}
        Return ONLY a raw JSON object: { "water_needs": number }`;
        
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: { responseMimeType: 'application/json' }
        });
        
        const text = response.text;
        if (!text) return 2500;
        return JSON.parse(text).water_needs;
    }
  } catch (error) {
    console.error("Water Prediction Error:", error);
    return 2500; // Fallback default
  }
};

/**
 * Analyze Mood Diary
 */
export const analyzeMoodAndSuggest = async (diaryEntry: string): Promise<{sentiment: string; suggestion: string}> => {
  try {
    if (USE_BACKEND) {
        const response = await fetch(`${BACKEND_URL}/analyze-mood`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ diary: diaryEntry })
        });
        const data = await response.json();
        const parsedData = typeof data === 'string' ? JSON.parse(data) : data;
        return parsedData;
    } else {
        // Client Side Fallback
        const prompt = `Analyze this diary entry: "${diaryEntry}"
        Return ONLY a raw JSON object:
        {
          "sentiment": "string (e.g., Happy, Stressed, Anxious, Energetic)",
          "suggestion": "string (a short helpful tip based on the mood)"
        }`;
        
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: { responseMimeType: 'application/json' }
        });
        
        const text = response.text;
        if (!text) throw new Error("No response");
        return JSON.parse(text);
    }
  } catch (error) {
    console.error("Mood Analysis Error:", error);
    return { sentiment: "Neutral", suggestion: "Keep tracking your mood to see patterns over time." };
  }
};
