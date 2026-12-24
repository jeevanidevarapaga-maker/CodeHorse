import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export const EMBEDDING_DIMENSIONS = 768; // must match the Pinecone index

export async function embed(texts: string[], kind: "document" | "query"): Promise<number[][]> {
  const vectors: number[][] = [];
  for (let i = 0; i < texts.length; i += 50) {
    const res = await ai.models.embedContent({
      model: "gemini-embedding-001",
      contents: texts.slice(i, i + 50),
      config: {
        taskType: kind === "document" ? "RETRIEVAL_DOCUMENT" : "RETRIEVAL_QUERY",
        outputDimensionality: EMBEDDING_DIMENSIONS,
      },
    });
    vectors.push(...(res.embeddings ?? []).map((e) => e.values ?? []));
  }
  return vectors;
}

export async function generate(prompt: string) {
  const res = await ai.models.generateContent({ model: "gemini-2.5-flash", contents: prompt });
  return res.text ?? "";
}
