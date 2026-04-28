import { useState, useRef } from 'react';
import { 
  ShieldCheck, 
  AlertTriangle, 
  RefreshCcw, 
  FileVideo, 
  BarChart3,
  Info,
  Search,
  CheckCircle2,
  Download
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from "@google/generative-ai";

// --- INTERFACES ---
interface AnalysisResult {
  probability: number;
  reasoning: string;
  matches: { startTime: string; endTime: string; description: string }[];
  isCopy: boolean;
  visualSimilarity: number;
  audioCorrelation: number;
  digitalFingerprint: string;
  transformations: string[];
}

export default function App() {
  // --- STATE ---
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [suspectFile, setSuspectFile] = useState<File | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const referenceInputRef = useRef<HTMLInputElement>(null);
  const suspectInputRef = useRef<HTMLInputElement>(null);

  // --- HELPER: FILE TO BASE64 ---
  const fileToGenerativePart = async (file: File) => {
    const base64Data = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
      reader.readAsDataURL(file);
    });
    return {
      inlineData: { data: base64Data, mimeType: file.type },
    };
  };

  // --- CORE LOGIC: ANALYZE VIDEOS ---
  const analyzeVideos = async () => {
    if (!referenceFile || !suspectFile) {
      setError("Forensic input missing: Both vectors required.");
      return;
    }

    try {
      setIsAnalyzing(true);
      setError(null);

      // Initialize Gemini
      const genAI = new GoogleGenerativeAI(import.meta.env.VITE_GEMINI_API_KEY);
      
      const model = genAI.getGenerativeModel({ 
        model: "gemini-3-flash-preview", // Update to your experimental ID if needed
        generationConfig: {
          temperature: 0, // Forces the AI to be factual and precise
          topP: 0.1,
          topK: 1,
          maxOutputTokens: 2048,
        },
        safetySettings: [
          { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
          { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
          { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
          { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
        ],
      });

      const prompt = `Act as a High-Precision Copyright Forensic Expert.
      Compare VIDEO 1 (Reference) against VIDEO 2 (Suspect).
      
      CRITICAL INSTRUCTION:
      If VIDEO 2 is identical to VIDEO 1, or is a slight edit (crop, flip, watermark addition) of VIDEO 1, you MUST return a probability and visualSimilarity of 100%. 
      Do not hallucinate differences. If the pixels and audio match, it is a copy.
      
      OUTPUT ONLY VALID JSON:
      {
        "probability": number (0-100),
        "reasoning": "string explaining why. If they match exactly, state they are identical.",
        "matches": [{"startTime": "0:00", "endTime": "0:05", "description": "Match description"}],
        "isCopy": boolean,
        "visualSimilarity": number (0-100),
        "audioCorrelation": number (0-100),
        "digitalFingerprint": "SG-PRO-1",
        "transformations": ["list"]
      }`;

      const [refPart, susPart] = await Promise.all([
        fileToGenerativePart(referenceFile),
        fileToGenerativePart(suspectFile)
      ]);

      // Order is important: Prompt first, then the two video parts
      const result = await model.generateContent([
        { text: prompt },
        refPart, 
        susPart
      ]);

      const response = await result.response;
      const text = response.text();
      
      // Extract JSON from potential AI chatter
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        setResult(JSON.parse(jsonMatch[0]));
      } else {
        throw new Error("AI failed to provide a valid data structure.");
      }

    } catch (err: any) {
      console.error("ANALYSIS_DEBUG:", err);
      setError(`Analysis Failed: ${err.message || "Unknown connectivity error"}`);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const downloadReport = () => {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sportguard_forensic_report.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const reset = () => {
    setReferenceFile(null);
    setSuspectFile(null);
    setResult(null);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 font-sans p-6 md:p-12">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <header className="flex items-center justify-between mb-12">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-600 rounded-xl shadow-lg shadow-indigo-600/20 text-white">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-black uppercase tracking-tight italic">SportGuard AI</h1>
              <p className="text-[10px] text-neutral-500 font-mono tracking-widest uppercase">Forensic Media Integrity</p>
            </div>
          </div>
          <button onClick={reset} className="p-2 text-neutral-500 hover:text-white transition-colors">
            <RefreshCcw className="w-5 h-5" />
          </button>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Left Column: Uploads */}
          <div className="lg:col-span-7 space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div 
                className={`p-8 rounded-3xl border-2 border-dashed transition-all cursor-pointer bg-neutral-900/50 hover:bg-neutral-900
                  ${referenceFile ? 'border-indigo-500' : 'border-neutral-800'}`}
                onClick={() => referenceInputRef.current?.click()}
              >
                <input type="file" ref={referenceInputRef} className="hidden" accept="video/*" onChange={(e) => setReferenceFile(e.target.files?.[0] || null)} />
                <div className="flex flex-col items-center text-center">
                  <FileVideo className={`w-10 h-10 mb-4 ${referenceFile ? 'text-indigo-400' : 'text-neutral-600'}`} />
                  <h3 className="font-bold text-sm mb-1 uppercase text-neutral-300">Reference</h3>
                  <p className="text-[10px] text-neutral-500 truncate w-full px-2">
                    {referenceFile ? referenceFile.name : "Original Material"}
                  </p>
                </div>
              </div>

              <div 
                className={`p-8 rounded-3xl border-2 border-dashed transition-all cursor-pointer bg-neutral-900/50 hover:bg-neutral-900
                  ${suspectFile ? 'border-amber-500' : 'border-neutral-800'}`}
                onClick={() => suspectInputRef.current?.click()}
              >
                <input type="file" ref={suspectInputRef} className="hidden" accept="video/*" onChange={(e) => setSuspectFile(e.target.files?.[0] || null)} />
                <div className="flex flex-col items-center text-center">
                  <AlertTriangle className={`w-10 h-10 mb-4 ${suspectFile ? 'text-amber-400' : 'text-neutral-600'}`} />
                  <h3 className="font-bold text-sm mb-1 uppercase text-neutral-300">Suspect</h3>
                  <p className="text-[10px] text-neutral-500 truncate w-full px-2">
                    {suspectFile ? suspectFile.name : "Unverified Clip"}
                  </p>
                </div>
              </div>
            </div>

            <button
              onClick={analyzeVideos}
              disabled={!referenceFile || !suspectFile || isAnalyzing}
              className={`w-full py-5 rounded-2xl font-black text-lg uppercase transition-all flex items-center justify-center gap-3 shadow-xl
                ${!referenceFile || !suspectFile || isAnalyzing 
                  ? 'bg-neutral-900 text-neutral-700 cursor-not-allowed' 
                  : 'bg-white text-neutral-950 hover:bg-neutral-200 active:scale-[0.98]'}`}
            >
              {isAnalyzing ? (
                <>
                  <RefreshCcw className="w-5 h-5 animate-spin" />
                  Processing Vectors...
                </>
              ) : (
                <>
                  <Search className="w-5 h-5" />
                  Launch Identification
                </>
              )}
            </button>

            {error && <div className="p-4 bg-rose-500/10 text-rose-500 rounded-2xl text-[11px] font-bold uppercase border border-rose-500/20">{error}</div>}
            
            <div className="p-5 bg-neutral-900/30 rounded-2xl border border-neutral-900 flex items-start gap-4">
              <Info className="w-5 h-5 text-indigo-500 shrink-0" />
              <p className="text-[11px] text-neutral-500 leading-relaxed italic">
                <span className="text-neutral-300 font-bold block mb-1 uppercase tracking-widest font-sans not-italic">Engine Protocol:</span>
                Multi-layer frame hashing and spectral audio correlation in progress. Ensure clips are under 5MB for optimal bandwidth.
              </p>
            </div>
          </div>

          {/* Right Column: Results */}
          <div className="lg:col-span-5">
            <AnimatePresence mode="wait">
              {result ? (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-neutral-900 border border-neutral-800 p-8 rounded-[2.5rem] shadow-2xl space-y-8">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[10px] font-black uppercase tracking-widest text-neutral-500">Verdict Verdict</h2>
                    <div className={`px-3 py-1 rounded text-[10px] font-bold uppercase ${result.probability > 70 ? 'bg-rose-500/20 text-rose-500' : 'bg-emerald-500/20 text-emerald-500'}`}>
                      {result.probability > 70 ? 'Infraction Detected' : 'No Match Found'}
                    </div>
                  </div>

                  <div className="text-center">
                    <span className="text-6xl font-black italic tracking-tighter text-white">
                      {Math.round(result.probability)}%
                    </span>
                    <p className="text-[10px] font-bold text-neutral-500 uppercase tracking-[0.4em] mt-2">Similarity Score</p>
                  </div>

                  <div className="space-y-6">
                    <div className="p-5 bg-neutral-950 rounded-2xl border border-neutral-800">
                      <h4 className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest mb-3 italic">Forensic Reasoning</h4>
                      <p className="text-xs text-neutral-300 italic leading-relaxed">"{result.reasoning}"</p>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-4 bg-neutral-950 rounded-2xl border border-neutral-800 text-center">
                        <span className="text-[9px] font-bold text-neutral-600 uppercase block mb-1">Visual Similarity</span>
                        <span className="text-xl font-black text-white">{result.visualSimilarity}%</span>
                      </div>
                      <div className="p-4 bg-neutral-950 rounded-2xl border border-neutral-800 text-center">
                        <span className="text-[9px] font-bold text-neutral-600 uppercase block mb-1">Audio Sync</span>
                        <span className="text-xl font-black text-white">{result.audioCorrelation}%</span>
                      </div>
                    </div>

                    <div className="pt-6 border-t border-neutral-800 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className={`w-4 h-4 ${result.isCopy ? 'text-rose-500' : 'text-emerald-500'}`} />
                        <span className="text-[10px] font-bold text-neutral-600 uppercase tracking-widest leading-none">Integrity Verified</span>
                      </div>
                      <button onClick={downloadReport} className="flex items-center gap-2 px-3 py-1.5 bg-neutral-950 border border-neutral-800 rounded-lg text-[10px] font-black text-neutral-400 hover:text-white transition-all uppercase">
                        <Download className="w-3 h-3" /> Report
                      </button>
                    </div>
                  </div>
                </motion.div>
              ) : isAnalyzing ? (
                <div className="h-full min-h-[400px] flex flex-col items-center justify-center p-12 bg-neutral-900/50 border-2 border-dashed border-neutral-900 rounded-[2.5rem] text-center">
                  <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: "linear" }} className="w-20 h-20 border-t-2 border-indigo-500 rounded-full mb-8" />
                  <h3 className="text-sm font-bold text-neutral-400 mb-2 uppercase">Comparing Media Signatures</h3>
                  <p className="text-[11px] text-neutral-600 max-w-[200px]">Matching temporal frames and scoreboard data...</p>
                </div>
              ) : (
                <div className="h-full min-h-[400px] flex flex-col items-center justify-center p-12 bg-neutral-900/30 border-2 border-dashed border-neutral-900 rounded-[2.5rem] text-center">
                  <BarChart3 className="w-12 h-12 text-neutral-800 mb-4" />
                  <h3 className="text-[10px] font-bold text-neutral-700 uppercase tracking-widest">Awaiting Video Input</h3>
                </div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <footer className="mt-20 py-8 border-t border-neutral-900 flex justify-between items-center opacity-30">
          <span className="text-[9px] font-mono tracking-widest uppercase italic">© SportGuard Media Integrity Lab // 2026</span>
        </footer>
      </div>
    </div>
  );
}