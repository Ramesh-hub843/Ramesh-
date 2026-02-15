
import { GoogleGenAI } from "@google/genai";
import { DataPoint, Statistics } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

export async function generateDataInsights(
  fileName: string, 
  stats: Record<string, Statistics>, 
  dataSample: DataPoint[]
): Promise<string> {
  const prompt = `
    You are a world-class Data Scientist and Business Consultant. 
    Analyze the following dataset metadata and statistical summary to provide 5 key actionable insights.
    
    Dataset Name: ${fileName}
    
    Statistical Summary:
    ${JSON.stringify(stats, null, 2)}
    
    Data Sample (First 5 rows):
    ${JSON.stringify(dataSample, null, 2)}
    
    Please provide:
    1. A brief executive summary of what this data represents.
    2. Significant trends or outliers identified.
    3. Three specific recommendations for the business based on these numbers.
    
    Return the response in clear Markdown format with headings.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        temperature: 0.7,
        topP: 0.95,
      }
    });

    return response.text || "No insights could be generated at this time.";
  } catch (error) {
    console.error("Gemini Insight Error:", error);
    return "Failed to connect to AI for insights. Please ensure your data is valid and try again.";
  }
}
