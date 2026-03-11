import React, { useState, useRef, useEffect } from 'react';
import { Upload, Image as ImageIcon, Video, Download, Wand2, Play, Settings2, Loader2, Car, Sparkles, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { generateCarImages, editCarImage, generateCarVideo } from '../services/ai';

const ANGLES = ['Front 3/4', 'Side Profile', 'Rear 3/4', 'Front', 'Rear', 'Top Down', 'Close up Detail'];
const ENVIRONMENTS = ['Studio Lighting', 'Neon Cyberpunk', 'Mountain Pass', 'Desert Highway'];
const SIZES = ['1K', '2K', '4K'] as const;

const LoadingState = ({ type, message }: { type: 'image' | 'video', message?: string }) => {
  const [progress, setProgress] = useState(0);
  const [step, setStep] = useState(0);

  const steps = type === 'video' 
    ? ["Analyzing base image...", "Calculating camera trajectory...", "Rendering frames...", "Encoding cinematic video..."]
    : ["Analyzing vehicle details...", "Setting up scene lighting...", "Rendering high-resolution textures...", "Applying final polish..."];

  useEffect(() => {
    const duration = type === 'video' ? 45000 : 12000;
    const interval = 100;
    const increment = 100 / (duration / interval);

    const timer = setInterval(() => {
      setProgress(p => Math.min(p + increment, 99));
    }, interval);

    const stepTimer = setInterval(() => {
      setStep(s => Math.min(s + 1, steps.length - 1));
    }, duration / steps.length);

    return () => {
      clearInterval(timer);
      clearInterval(stepTimer);
    };
  }, [type, steps.length]);

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/90 backdrop-blur-md z-30 p-8">
      <div className="w-full max-w-md space-y-8">
        <div className="flex flex-col items-center text-center space-y-6">
          <div className="relative">
            <div className="w-20 h-20 rounded-full border-4 border-zinc-800 flex items-center justify-center bg-zinc-900">
              {type === 'video' ? (
                <Video className="w-8 h-8 text-indigo-500 animate-pulse" />
              ) : (
                <Sparkles className="w-8 h-8 text-indigo-500 animate-pulse" />
              )}
            </div>
            <svg className="absolute inset-0 w-20 h-20 transform -rotate-90">
              <circle
                cx="40"
                cy="40"
                r="38"
                stroke="currentColor"
                strokeWidth="4"
                fill="none"
                className="text-indigo-500 transition-all duration-200 ease-out"
                strokeDasharray="238.76"
                strokeDashoffset={238.76 - (238.76 * progress) / 100}
              />
            </svg>
          </div>
          <div>
            <h3 className="text-xl font-medium text-zinc-100 mb-2">
              {message || (type === 'video' ? 'Generating Cinematic Video' : 'Rendering Mockups')}
            </h3>
            <p className="text-sm text-indigo-400 font-medium animate-pulse h-5">
              {steps[step]}
            </p>
          </div>
        </div>
        
        <div className="space-y-3">
          <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden">
            <div 
              className="h-full bg-indigo-500 transition-all duration-200 ease-out relative"
              style={{ width: `${progress}%` }}
            >
              <div className="absolute inset-0 bg-white/20 animate-pulse w-full" />
            </div>
          </div>
          <div className="flex justify-between text-xs text-zinc-500 font-mono">
            <span>{Math.floor(progress)}%</span>
            <span>{type === 'video' ? '~1 min' : '~15 sec'}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export const AutoStudio = () => {
  const [details, setDetails] = useState({ year: '', make: '', model: '', color: '' });
  const [angles, setAngles] = useState<string[]>([ANGLES[0]]);
  const [environment, setEnvironment] = useState('');
  const [size, setSize] = useState<typeof SIZES[number]>('1K');
  
  const [referenceImages, setReferenceImages] = useState<{data: string, mimeType: string}[]>([]);
  
  const [generatedImages, setGeneratedImages] = useState<string[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  
  const [editPrompt, setEditPrompt] = useState('');
  const [isEditingImage, setIsEditingImage] = useState(false);
  
  const [videos, setVideos] = useState<Record<number, string>>({});
  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
  const [videoPrompt, setVideoPrompt] = useState('');
  const [videoError, setVideoError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []) as File[];
    if (files.length === 0) return;

    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setReferenceImages(prev => [...prev, { data: event.target!.result as string, mimeType: file.type }]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleGenerateImage = async () => {
    setIsGeneratingImage(true);
    setImageError(null);
    setVideos({});
    setSelectedIndex(0);
    try {
      const imgs = await generateCarImages(details, angles, environment, size, referenceImages);
      setGeneratedImages(imgs);
    } catch (err: any) {
      setImageError(err.message || 'Failed to generate images');
    } finally {
      setIsGeneratingImage(false);
    }
  };

  const handleEditImage = async () => {
    const currentImage = generatedImages[selectedIndex];
    if (!currentImage || !editPrompt) return;
    setIsEditingImage(true);
    setImageError(null);
    try {
      const mimeType = currentImage.split(';')[0].split(':')[1];
      const img = await editCarImage(currentImage, mimeType, editPrompt);
      setGeneratedImages(prev => {
        const newImgs = [...prev];
        newImgs[selectedIndex] = img;
        return newImgs;
      });
      setEditPrompt('');
    } catch (err: any) {
      setImageError(err.message || 'Failed to edit image');
    } finally {
      setIsEditingImage(false);
    }
  };

  const handleGenerateVideo = async () => {
    const currentImage = generatedImages[selectedIndex];
    if (!currentImage) return;
    setIsGeneratingVideo(true);
    setVideoError(null);
    try {
      const mimeType = currentImage.split(';')[0].split(':')[1];
      const vid = await generateCarVideo(currentImage, mimeType, videoPrompt);
      setVideos(prev => ({ ...prev, [selectedIndex]: vid }));
    } catch (err: any) {
      setVideoError(err.message || 'Failed to generate video');
    } finally {
      setIsGeneratingVideo(false);
    }
  };

  const removeReferenceImage = (index: number) => {
    setReferenceImages(prev => prev.filter((_, i) => i !== index));
  };

  const toggleAngle = (a: string) => {
    setAngles(prev => prev.includes(a) ? prev.filter(x => x !== a) : [...prev, a]);
  };

  const handleExportAll = () => {
    const timestamp = Date.now();
    generatedImages.forEach((img, idx) => {
      const link = document.createElement('a');
      link.href = img;
      link.download = `autostudio-image-${idx + 1}-${timestamp}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    });

    Object.entries(videos).forEach(([idx, vid]) => {
      if (vid) {
        const link = document.createElement('a');
        link.href = vid as string;
        link.download = `autostudio-video-${parseInt(idx) + 1}-${timestamp}.mp4`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    });
  };

  const currentImage = generatedImages[selectedIndex];
  const currentVideo = videos[selectedIndex];

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans flex flex-col md:flex-row">
      {/* Sidebar Controls */}
      <div className="w-full md:w-96 bg-zinc-900 border-r border-zinc-800 flex flex-col h-screen overflow-y-auto">
        <div className="p-6 border-b border-zinc-800">
          <div className="flex items-center gap-3 mb-1">
            <div className="w-8 h-8 bg-indigo-500 rounded-lg flex items-center justify-center">
              <Car className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">AutoStudio AI</h1>
          </div>
          <p className="text-xs text-zinc-400">Cinematic Mockup Generator</p>
        </div>

        <div className="p-6 flex-1 flex flex-col gap-6">
          {/* Car Details */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider flex items-center gap-2">
              <Settings2 className="w-4 h-4" /> Vehicle Details <span className="text-zinc-600 text-[10px]">(Optional)</span>
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-zinc-500 mb-1">Year</label>
                <input 
                  type="text" 
                  value={details.year}
                  onChange={e => setDetails({...details, year: e.target.value})}
                  placeholder="e.g. 2024"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-500 mb-1">Make</label>
                <input 
                  type="text" 
                  value={details.make}
                  onChange={e => setDetails({...details, make: e.target.value})}
                  placeholder="e.g. Porsche"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs text-zinc-500 mb-1">Model</label>
                <input 
                  type="text" 
                  value={details.model}
                  onChange={e => setDetails({...details, model: e.target.value})}
                  placeholder="e.g. 911 GT3 RS"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs text-zinc-500 mb-1">Color</label>
                <input 
                  type="text" 
                  value={details.color}
                  onChange={e => setDetails({...details, color: e.target.value})}
                  placeholder="e.g. Guards Red"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>
            </div>
          </div>

          {/* Reference Images */}
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider">Reference Images (Optional)</h2>
            <div className="flex flex-wrap gap-2">
              {referenceImages.map((img, i) => (
                <div key={i} className="relative w-16 h-16 rounded-lg overflow-hidden border border-zinc-700 group">
                  <img src={img.data} alt="Ref" className="w-full h-full object-cover" />
                  <button 
                    onClick={() => removeReferenceImage(i)}
                    className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="w-4 h-4 text-white" />
                  </button>
                </div>
              ))}
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="w-16 h-16 rounded-lg border border-dashed border-zinc-700 flex flex-col items-center justify-center text-zinc-500 hover:text-zinc-300 hover:border-zinc-500 transition-colors"
              >
                <Upload className="w-5 h-5 mb-1" />
                <span className="text-[10px]">Upload</span>
              </button>
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileUpload} 
                accept="image/*" 
                multiple 
                className="hidden" 
              />
            </div>
          </div>

          {/* Scene Setup */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider flex items-center gap-2">
              <ImageIcon className="w-4 h-4" /> Scene Setup
            </h2>
            <div>
              <label className="block text-xs text-zinc-500 mb-2">Camera Angles (Select multiple)</label>
              <div className="flex flex-wrap gap-2">
                {ANGLES.map(a => (
                  <button
                    key={a}
                    onClick={() => toggleAngle(a)}
                    className={`px-3 py-1.5 text-xs rounded-full border transition-colors ${angles.includes(a) ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'}`}
                  >
                    {a}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs text-zinc-500 mb-1">Custom Environment</label>
              <input 
                type="text"
                value={environment}
                onChange={e => setEnvironment(e.target.value)}
                placeholder="e.g., Neon Cyberpunk, Mountain Pass..."
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
              />
              <div className="flex flex-wrap gap-1 mt-2">
                {ENVIRONMENTS.map(env => (
                  <button
                    key={env}
                    onClick={() => setEnvironment(env)}
                    className="text-[10px] px-2 py-1 rounded bg-zinc-800 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-700 transition-colors"
                  >
                    {env}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs text-zinc-500 mb-1">Resolution</label>
              <div className="flex bg-zinc-950 rounded-lg p-1 border border-zinc-800">
                {SIZES.map(s => (
                  <button
                    key={s}
                    onClick={() => setSize(s)}
                    className={`flex-1 py-1.5 text-xs rounded-md transition-colors ${size === s ? 'bg-zinc-800 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>

        </div>
        
        <div className="p-6 border-t border-zinc-800 bg-zinc-900/50">
          <button
            onClick={handleGenerateImage}
            disabled={isGeneratingImage || angles.length === 0}
            className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-600/50 disabled:cursor-not-allowed text-white font-medium py-3 px-4 rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            {isGeneratingImage ? (
              <><Loader2 className="w-5 h-5 animate-spin" /> Generating...</>
            ) : (
              <><Sparkles className="w-5 h-5" /> Generate Mockup{angles.length > 1 ? 's' : ''}</>
            )}
          </button>
          {imageError && <p className="mt-2 text-xs text-red-400 text-center">{imageError}</p>}
        </div>
      </div>

      {/* Main Preview Area */}
      <div className="flex-1 flex flex-col bg-zinc-950 relative overflow-hidden">
        {/* Top Bar */}
        {generatedImages.length > 0 && !isGeneratingImage && (
          <div className="absolute top-0 right-0 p-6 z-20">
            <button 
              onClick={handleExportAll}
              className="bg-zinc-800/80 hover:bg-zinc-700 backdrop-blur-md text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 shadow-lg transition-colors border border-zinc-700"
            >
              <Download className="w-4 h-4" /> Export All ({generatedImages.length + Object.values(videos).filter(Boolean).length})
            </button>
          </div>
        )}

        {/* Canvas Area */}
        <div className="flex-1 p-8 flex flex-col items-center justify-center relative">
          {generatedImages.length === 0 && !isGeneratingImage && (
            <div className="text-center text-zinc-600 max-w-md">
              <ImageIcon className="w-16 h-16 mx-auto mb-4 opacity-50" />
              <h3 className="text-lg font-medium text-zinc-400 mb-2">No Mockup Generated</h3>
              <p className="text-sm">Configure your vehicle details and scene setup in the sidebar, then click Generate Mockups to create photorealistic images.</p>
            </div>
          )}

          {isGeneratingImage && (
            <LoadingState type="image" message={`Rendering high-resolution mockup${angles.length > 1 ? 's' : ''}...`} />
          )}

          <AnimatePresence mode="wait">
            {currentImage && !isGeneratingImage && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="relative w-full max-w-5xl aspect-video rounded-2xl overflow-hidden shadow-2xl border border-zinc-800 group"
              >
                {currentVideo ? (
                  <video 
                    src={currentVideo} 
                    autoPlay 
                    loop 
                    controls 
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <img 
                    src={currentImage} 
                    alt="Generated Mockup" 
                    className="w-full h-full object-cover"
                  />
                )}

                {/* Overlay Controls */}
                <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <a 
                    href={currentVideo || currentImage} 
                    download={`autostudio-${Date.now()}.${currentVideo ? 'mp4' : 'png'}`}
                    className="bg-black/50 hover:bg-black/80 backdrop-blur-md text-white p-2 rounded-lg transition-colors"
                    title="Download"
                  >
                    <Download className="w-5 h-5" />
                  </a>
                </div>

                {/* Video Generation Overlay */}
                {!currentVideo && (
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/20">
                    <button
                      onClick={handleGenerateVideo}
                      disabled={isGeneratingVideo}
                      className="bg-indigo-600/90 hover:bg-indigo-500 backdrop-blur-md text-white p-4 rounded-full shadow-2xl transform hover:scale-105 transition-all disabled:opacity-50 disabled:hover:scale-100"
                    >
                      {isGeneratingVideo ? (
                        <Loader2 className="w-8 h-8 animate-spin" />
                      ) : (
                        <Play className="w-8 h-8 ml-1" />
                      )}
                    </button>
                  </div>
                )}
                
                {isGeneratingVideo && (
                  <LoadingState type="video" message="Generating cinematic video..." />
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Gallery Thumbnails */}
          {generatedImages.length > 1 && !isGeneratingImage && (
            <div className="mt-6 flex gap-3 p-3 bg-zinc-900/80 backdrop-blur-md rounded-2xl border border-zinc-800 max-w-full overflow-x-auto">
              {generatedImages.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setSelectedIndex(idx)}
                  className={`relative w-24 h-16 shrink-0 rounded-lg overflow-hidden border-2 transition-all ${selectedIndex === idx ? 'border-indigo-500 scale-105 shadow-lg' : 'border-transparent opacity-60 hover:opacity-100'}`}
                >
                  <img src={img} alt={`Angle ${idx + 1}`} className="w-full h-full object-cover" />
                  {videos[idx] && (
                    <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                      <Video className="w-4 h-4 text-white" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Bottom Toolbar (Edit & Video Prompts) */}
        {currentImage && (
          <div className="bg-zinc-900 border-t border-zinc-800 p-4 shrink-0">
            <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Image Editing */}
              <div className="bg-zinc-950 rounded-xl p-3 border border-zinc-800 flex gap-2">
                <input 
                  type="text" 
                  value={editPrompt}
                  onChange={e => setEditPrompt(e.target.value)}
                  placeholder="Edit image (e.g., 'change wheels to black')"
                  className="flex-1 bg-transparent border-none focus:outline-none text-sm px-2"
                  onKeyDown={e => e.key === 'Enter' && handleEditImage()}
                />
                <button 
                  onClick={handleEditImage}
                  disabled={isEditingImage || !editPrompt}
                  className="bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-white p-2 rounded-lg transition-colors flex items-center justify-center"
                >
                  {isEditingImage ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                </button>
              </div>

              {/* Video Prompt */}
              <div className="bg-zinc-950 rounded-xl p-3 border border-zinc-800 flex gap-2">
                <input 
                  type="text" 
                  value={videoPrompt}
                  onChange={e => setVideoPrompt(e.target.value)}
                  placeholder="Video motion (e.g., 'smooth tracking shot')"
                  className="flex-1 bg-transparent border-none focus:outline-none text-sm px-2"
                  onKeyDown={e => e.key === 'Enter' && handleGenerateVideo()}
                />
                <button 
                  onClick={handleGenerateVideo}
                  disabled={isGeneratingVideo || !!currentVideo}
                  className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white px-4 py-2 rounded-lg transition-colors flex items-center justify-center gap-2 text-sm font-medium"
                >
                  {isGeneratingVideo ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Video className="w-4 h-4" /> Animate</>}
                </button>
              </div>
            </div>
            {videoError && <p className="text-center text-xs text-red-400 mt-2">{videoError}</p>}
          </div>
        )}
      </div>
    </div>
  );
};
