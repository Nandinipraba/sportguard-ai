import express from 'express';
import multer from 'multer';
import cors from 'cors';
import dotenv from 'dotenv';
import { GoogleGenerativeAI } from "@google/generative-ai";

dotenv.config();
const app = express();
const upload = multer({ storage: multer.memoryStorage() });

app.use(cors());
app.use(express.json());

const genAI = new GoogleGenerativeAI(process.env.VITE_GEMINI_API_KEY);

app.post('/api/analyze', upload.fields([{ name: 'reference' }, { name: 'suspect' }]), async (req, res) => {
  try {
    // FIX: Using the experimental ID for Gemini 3 Flash Preview
    // Note: If this still gives a 404, check the "Model" dropdown in AI Studio 
    // and use that EXACT text (e.g., "gemini-3-flash-preview-001")
    const model = genAI.getGenerativeModel({ model: "gemini-3-flash-preview" });
    
    const prompt = `Compare these two sports media videos for copyright infringement. 
    Return ONLY strict JSON format:
    {
      "probability": 85,
      "reasoning": "Matching sequences found.",
      "matches": [{"startTime": "0:01", "endTime": "0:05", "description": "Match"}],
      "isCopy": true,
      "visualSimilarity": 92,
      "audioCorrelation": 88,
      "digitalFingerprint": "SG-PRO",
      "transformations": ["None"]
    }`;

    const parts = [
      { text: prompt },
      { 
        inlineData: { 
          mimeType: req.files['reference'][0].mimetype, 
          data: req.files['reference'][0].buffer.toString('base64') 
        } 
      },
      { 
        inlineData: { 
          mimeType: req.files['suspect'][0].mimetype, 
          data: req.files['suspect'][0].buffer.toString('base64') 
        } 
      }
    ];

    const result = await model.generateContent(parts);
    const response = await result.response;
    const text = response.text();
    
    // Clean JSON formatting
    const cleanJson = text.replace(/```json|```/g, "").trim();
    res.json(JSON.parse(cleanJson));

  } catch (error) {
    console.error("Gemini Error:", error);
    res.status(500).json({ error: `Model Error: ${error.message}. Try changing the model ID in server.js if this continues.` });
  }
});

app.listen(3001, () => console.log('Forensic Server on http://localhost:3001'));