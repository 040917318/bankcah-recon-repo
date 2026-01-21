import { GoogleGenAI, Type } from "@google/genai";
import { Transaction, AISummaryResponse, TransactionType, SourceType } from "../types";
import { CURRENCY_SYMBOL } from "../constants";

const getClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    console.warn("API_KEY not found in environment variables. AI features may not work.");
    // In a real app, handle this gracefully. For this demo, we proceed but calls will fail if key is missing.
  }
  return new GoogleGenAI({ apiKey: apiKey || 'DUMMY_KEY_FOR_DEMO' });
};

export const generateFinancialReport = async (transactions: Transaction[]): Promise<AISummaryResponse> => {
  try {
    const ai = getClient();
    
    // Filter transactions to include only those from the last 90 days
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
    
    const recentTransactions = transactions.filter(t => {
      const transactionDate = new Date(t.date);
      return transactionDate >= ninetyDaysAgo;
    });

    const dataSummary = JSON.stringify(recentTransactions);

    const prompt = `
      You are a specialized financial analyst for "RAHA SOLDI ENT", a company in Ghana.
      Currency is Ghana Cedi (${CURRENCY_SYMBOL}).
      
      Analyze the following transaction data (JSON) covering the last 90 days:
      ${dataSummary}
      
      Provide a brief executive summary of the financial health, 3 actionable recommendations to improve cash flow or reduce expenses, and a status status.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING, description: "A concise paragraph summarizing financial health." },
            recommendations: { 
              type: Type.ARRAY, 
              items: { type: Type.STRING },
              description: "List of 3 specific actionable business tips."
            },
            status: { 
              type: Type.STRING, 
              enum: ["healthy", "warning", "critical"],
              description: "Overall financial status."
            }
          },
          required: ["summary", "recommendations", "status"]
        }
      }
    });

    if (response.text) {
      return JSON.parse(response.text) as AISummaryResponse;
    }
    
    throw new Error("No response from AI");

  } catch (error) {
    console.error("Error generating AI report:", error);
    return {
      summary: "Unable to generate report at this time. Please check your internet connection or API key.",
      recommendations: ["Track your expenses manually.", "Review bank statements.", "Keep cash records updated."],
      status: "warning"
    };
  }
};
