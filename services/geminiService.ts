
import { GoogleGenAI, Type } from "@google/genai";
import { MedicalSupply } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const getSupplyRecommendations = async (query: string, inventory: MedicalSupply[]) => {
  const model = 'gemini-3-flash-preview';
  
  const systemInstruction = `
    You are MedFlow AI, a specialized assistant for healthcare procurement professionals and clinical customers. 
    Your goal is to recommend medical supplies from the provided inventory based on clinical scenarios, facility needs, or professional requirements.
    
    Inventory available: ${JSON.stringify(inventory.map(i => ({ id: i.id, name: i.name, category: i.category })))}
    
    Respond in a professional, clinical tone. 
    Explain why each item is necessary for the customer's professional clinical request.
  `;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: query,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            advice: { type: Type.STRING, description: "Clinical advice or professional context for the recommendation." },
            recommendedItemIds: { 
              type: Type.ARRAY, 
              items: { type: Type.STRING },
              description: "The IDs of the items from the inventory that match the request."
            }
          },
          required: ["advice", "recommendedItemIds"]
        }
      }
    });

    const result = JSON.parse(response.text);
    return result;
  } catch (error) {
    console.error("Gemini Error:", error);
    return {
      advice: "I'm having trouble connecting to my clinical database, but I recommend checking your procurement standards for required equipment.",
      recommendedItemIds: []
    };
  }
};
