const { onRequest } = require("firebase-functions/v2/https");
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const { GoogleGenerativeAI } = require("@google/generative-ai");

// 1. Initialize Express
const app = express();
app.use(cors({ origin: true }));

// 2. Setup Multer for video file handling (Memory Storage)
const upload = multer({ storage: multer.memoryStorage() });

// 3. Initialize Gemini (Using your provided API key)
const genAI = new GoogleGenerativeAI("AIzaSyDDJgm8Ri71LIm3qaUwRiSGvM4EIfI0Tbs");

app.post("/analyze", upload.fields([{ name: 'reference' }, { name: 'suspect' }]), async (req, res) => {
  try {
    // We use gemini-1.5-flash for speed and cost-efficiency
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    
    const prompt = `Analyze these two sports videos. 
    Video 1 is the 'Reference Video' (authoritative source).
    Video 2 is the 'Suspect Video' (potential unauthorized copy).
    
    Compare them for visual/audio matches and transformations (crops/flips).
    Return ONLY strict JSON format:
    {
      "probability": number,
      "reasoning": "string",
      "matches": [{"startTime": "0:00", "endTime": "0:05", "description": "Match description"}],
      "isCopy": boolean,
      "visualSimilarity": number,
      "audioCorrelation": number,
      "digitalFingerprint": "SG-PRO-1",
      "transformations": ["list", "of", "edits"]
    }`;

    // Convert uploaded buffers to Base64 for the AI
    const parts = [
      { text: prompt },
      { inlineData: { mimeType: req.files['reference'][0].mimetype, data: req.files['reference'][0].buffer.toString('base64') }},
      { inlineData: { mimeType: req.files['suspect'][0].mimetype, data: req.files['suspect'][0].buffer.toString('base64') }}
    ];

    const result = await model.generateContent(parts);
    const response = await result.response;
    const text = response.text();
    
    // Remove any markdown formatting (like ```json) and parse
    const cleanJson = text.replace(/```json|```/g, "").trim();
    res.json(JSON.parse(cleanJson));

  } catch (error) {
    console.error("Forensic Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// 4. Export the function with increased resources (1GB RAM and 5 min timeout)
exports.api = onRequest({ 
  timeoutSeconds: 300, 
  memory: "1GiB",
  cors: true 
}, app);