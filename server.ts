import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// Parse json payloads
app.use(express.json());

// Initialize Gemini SDK lazily to avoid crashing on start if key is missing
let aiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      console.warn("GEMINI_API_KEY is not defined. Smart matching features will run in mock mode.");
    }
    aiClient = new GoogleGenAI({
      apiKey: key || "MOCK_KEY",
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

// Check environment variables health
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    environment: {
      hasGeminiKey: !!process.env.GEMINI_API_KEY,
      hasAppUrl: !!process.env.APP_URL,
    }
  });
});

// Post a smart-matching analysis request
app.post("/api/match", async (req, res) => {
  const { lostItems, foundItems } = req.body;

  if (!lostItems || !foundItems || !Array.isArray(lostItems) || !Array.isArray(foundItems)) {
    return res.status(400).json({ error: "lostItems and foundItems must be provided as arrays." });
  }

  // If there are no items to match, return empty array instantly
  if (lostItems.length === 0 || foundItems.length === 0) {
    return res.json({ matches: [] });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    // Elegant fallback simulation if user has not set a Gemini API key yet, for seamless preview
    console.log("Using local heuristic matching since GEMINI_API_KEY is missing...");
    const matches = [];
    for (const lost of lostItems) {
      for (const found of foundItems) {
        // Simple heuristic match on category and some text overlap
        const catMatch = lost.category.toLowerCase() === found.category.toLowerCase();
        const keywordOverlap = lost.title.toLowerCase().split(" ").some((w: string) => 
          w.length > 3 && found.title.toLowerCase().includes(w)
        ) || lost.description.toLowerCase().split(" ").some((w: string) => 
          w.length > 3 && found.description.toLowerCase().includes(w)
        );

        if (catMatch && keywordOverlap) {
          matches.push({
            lostItemId: lost.id,
            foundItemId: found.id,
            lostItemTitle: lost.title,
            foundItemTitle: found.title,
            passengerId: lost.passengerId,
            driverId: found.driverId,
            passengerContact: lost.passengerContact,
            driverContact: found.driverContact,
            similarityScore: 85,
            matchingReason: `Highly likely match! Heuristically connected via matching category (${lost.category}) and sharing similar keywords in descriptions.`,
            status: "pending",
            createdAt: new Date().toISOString()
          });
        }
      }
    }
    return res.json({ matches });
  }

  try {
    const ai = getGeminiClient();

    const prompt = `
You are a smart matching system for a rideshare Lost & Found service.
Analyze the following lists of Lost Items (reported by passengers) and Found Items (reported by drivers in their cars).
Identify potential matches. For each potential match, calculate a similarity score from 0 to 100 based on similarity of description, category, date, and any known car model or plate.
Only report high confidence matches (score >= 60).

Lost Items List:
${JSON.stringify(lostItems.map(item => ({
  id: item.id,
  title: item.title,
  description: item.description,
  category: item.category,
  dateLost: item.dateLost,
  timeLost: item.timeLost,
  locationLost: item.locationLost,
  carPlateKnown: item.carPlateKnown,
  passengerId: item.passengerId,
  passengerContact: item.passengerContact
})), null, 2)}

Found Items List:
${JSON.stringify(foundItems.map(item => ({
  id: item.id,
  title: item.title,
  description: item.description,
  category: item.category,
  dateFound: item.dateFound,
  timeFound: item.timeFound,
  locationFound: item.locationFound,
  carPlate: item.carPlate,
  carModel: item.carModel,
  driverId: item.driverId,
  driverContact: item.driverContact
})), null, 2)}

Provide the output strictly as a JSON array of match objects. Do not wrap it in markdown block labels, output raw JSON only.
Match object structure properties:
- lostItemId: string (the id of the lost item)
- foundItemId: string (the id of the found item)
- lostItemTitle: string
- foundItemTitle: string
- passengerId: string
- driverId: string
- passengerContact: string (from the lost item)
- driverContact: string (from the found item)
- similarityScore: number (0-100 score)
- matchingReason: string (detailed human-friendly reason why they likely match, highlighting similarities)
- status: "pending"
- createdAt: string (current date time ISO format)
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        systemInstruction: "You are a professional full-text search matching AI that returns valid JSON format array only.",
      }
    });

    const textClean = response.text ? response.text.trim() : "[]";
    const matches = JSON.parse(textClean);
    return res.json({ matches });
  } catch (error) {
    console.error("AI matching failed:", error);
    return res.status(500).json({ error: "AI matching failed." });
  }
});

async function startServer() {
  // Vite integration
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
