import { useEventCallback } from "@/hooks/useEventCallback";
import { useState, useEffect, useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import { motion, useReducedMotion } from "framer-motion";
import { 
  Play, 
  Pause, 
  Square, 
  SkipForward,
  Volume2,
  VolumeX,
  Loader2,
  AudioLines,
  Sparkles
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  getVoicesForLanguage,
  getDefaultVoice,
  isNeuralVoice,
  isVoxtralVoice,
  getVoxtralVoiceId,
  getStoredVoicePreference,
  storeVoicePreference,
  webSpeechLanguages,
  type VoiceOption,
} from "@/lib/tts-voice-config";
import { supabase } from "@/integrations/supabase/client";

interface GameAudioPlayerProps {
  text: string;
  language?: string;
  onClose?: () => void;
  compact?: boolean;
}

// Preferred voice patterns for Web Speech API fallback
const preferredVoicePatterns: Record<string, string[]> = {
  de: ["Google Deutsch", "Microsoft Katja", "Microsoft Hedda", "Anna", "Petra", "Helena"],
  en: ["Google US English", "Google UK English Female", "Microsoft Zira", "Samantha", "Karen", "Moira"],
  es: ["Google español", "Microsoft Helena", "Microsoft Laura", "Monica", "Paulina"],
  fr: ["Google français", "Microsoft Julie", "Microsoft Caroline", "Amélie", "Thomas"],
  it: ["Google italiano", "Microsoft Elsa", "Alice", "Federica"],
  nl: ["Google Nederlands", "Microsoft", "Ellen", "Xander"],
  pl: ["Google polski", "Microsoft Paulina", "Zosia", "Ewa"],
  pt: ["Google português", "Microsoft Maria", "Joana", "Luciana"],
  tr: ["Google Türkçe", "Microsoft Tolga", "Yelda"],
  ar: ["Google العربية", "Microsoft", "Maged", "Laila"]
};

export const GameAudioPlayer = ({ text, language = "de", onClose, compact = false }: GameAudioPlayerProps) => {
  const { t, i18n } = useTranslation();
  const reducedMotion = useReducedMotion();
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [volume, setVolume] = useState(80);
  const [isMuted, setIsMuted] = useState(false);
  const [browserVoices, setBrowserVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [currentSection, setCurrentSection] = useState(0);
  
  // Voice selection state
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>("");
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [isModelReady, setIsModelReady] = useState(false);
  const [vitsModule, setVitsModule] = useState<typeof import("@diffusionstudio/vits-web")>(null);
  
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const synthRef = useRef<SpeechSynthesis | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const progressIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  
  // Split text into sections for navigation
  const sections = text.split(/\*\*[^*]+\*\*/).filter(Boolean).map(s => s.trim());
  const sectionHeaders = text.match(/\*\*[^*]+\*\*/g) || [];
  
  const currentLang = (language || i18n.language || "de").split('-')[0].split('_')[0];
  const speechLang = webSpeechLanguages[currentLang] || "de-DE";
  
  // Get available voices for current language
  const availableVoices = getVoicesForLanguage(currentLang);
  const selectedVoice = availableVoices.find(v => v.id === selectedVoiceId);
  const isVoxtral = selectedVoiceId ? isVoxtralVoice(selectedVoiceId) : false;
  const isNeural = selectedVoiceId ? isNeuralVoice(selectedVoiceId) : false;

  // Initialize voice selection from preferences
  useEffect(() => {
    const stored = getStoredVoicePreference(currentLang);
    if (stored && availableVoices.some(v => v.id === stored)) {
      setSelectedVoiceId(stored);
    } else {
      setSelectedVoiceId(getDefaultVoice(currentLang));
    }
  }, [currentLang, availableVoices]);

  // Load VITS module dynamically
  useEffect(() => {
    if (isNeural && !vitsModule) {
      import('@diffusionstudio/vits-web').then((module) => {
        setVitsModule(module);
      }).catch((err) => {
        console.error('Failed to load VITS module:', err);
      });
    }
  }, [isNeural, vitsModule]);

  // Check if neural model is ready
  useEffect(() => {
    if (isNeural && vitsModule && selectedVoiceId) {
      // Check if model is already downloaded
      vitsModule.stored().then((storedVoices: string[]) => {
        setIsModelReady(storedVoices.includes(selectedVoiceId));
      }).catch(() => {
        setIsModelReady(false);
      });
    } else {
      setIsModelReady(false);
    }
  }, [isNeural, vitsModule, selectedVoiceId]);

  // Load browser voices for Web Speech API fallback
  useEffect(() => {
    synthRef.current = window.speechSynthesis;
    
    const loadVoices = () => {
      const voices = synthRef.current?.getVoices() || [];
      if (voices.length > 0) {
        setBrowserVoices(voices);
      }
    };
    
    loadVoices();
    
    if (synthRef.current) {
      synthRef.current.onvoiceschanged = loadVoices;
    }
    
    const retryTimeout = setTimeout(loadVoices, 100);
    
    return () => {
      clearTimeout(retryTimeout);
      if (synthRef.current) {
        synthRef.current.cancel();
      }
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  // Handle voice selection change
  const handleVoiceChange = (voiceId: string) => {
    handleStop();
    setSelectedVoiceId(voiceId);
    storeVoicePreference(currentLang, voiceId);
    setIsModelReady(false);
    
    // Check model availability for neural voices
    if (isNeuralVoice(voiceId) && vitsModule) {
      vitsModule.stored().then((storedVoices: string[]) => {
        setIsModelReady(storedVoices.includes(voiceId));
      }).catch(() => {
        setIsModelReady(false);
      });
    }
  };

  // Find best Web Speech voice
  const getBestWebSpeechVoice = useCallback(() => {
    if (!browserVoices.length) return null;
    
    const langPrefix = speechLang.split("-")[0];
    const preferredPatterns = preferredVoicePatterns[langPrefix] || [];
    
    const languageVoices = browserVoices.filter(v => 
      v.lang === speechLang || v.lang.startsWith(langPrefix)
    );
    
    if (languageVoices.length === 0) {
      return browserVoices[0];
    }
    
    for (const pattern of preferredPatterns) {
      const match = languageVoices.find(v => 
        v.name.toLowerCase().includes(pattern.toLowerCase())
      );
      if (match) return match;
    }
    
    const googleVoice = languageVoices.find(v => v.name.includes("Google"));
    if (googleVoice) return googleVoice;
    
    const microsoftVoice = languageVoices.find(v => v.name.includes("Microsoft"));
    if (microsoftVoice) return microsoftVoice;
    
    return languageVoices[0];
  }, [browserVoices, speechLang]);

  // Clean text for speech
  const cleanTextForSpeech = (inputText: string): string => {
    return inputText
      .replace(/\*\*([^*]+)\*\*/g, "$1")
      .replace(/\*([^*]+)\*/g, "$1")
      .replace(/^[-•]\s*/gm, "")
      .replace(/\n+/g, ". ")
      .replace(/\s+/g, " ")
      .trim();
  };

  // Play with VITS neural TTS
  const playWithVITS = async (textToSpeak: string) => {
    if (!vitsModule || !selectedVoiceId) return;
    
    setIsLoading(true);
    
    try {
      const wav = await vitsModule.predict({
        text: textToSpeak,
        voiceId: selectedVoiceId as Parameters<typeof vitsModule.download>[0],
      });
      
      const audioUrl = URL.createObjectURL(wav);
      const audio = new Audio(audioUrl);
      audioRef.current = audio;
      
      audio.volume = isMuted ? 0 : volume / 100;
      
      audio.onplay = () => {
        setIsLoading(false);
        setIsPlaying(true);
        setIsPaused(false);
      };
      
      audio.ontimeupdate = () => {
        if (audio.duration) {
          setProgress((audio.currentTime / audio.duration) * 100);
        }
      };
      
      audio.onended = () => {
        setIsPlaying(false);
        setIsPaused(false);
        setProgress(100);
        URL.revokeObjectURL(audioUrl);
        setTimeout(() => setProgress(0), 1000);
      };
      
      audio.onerror = () => {
        setIsLoading(false);
        setIsPlaying(false);
        toast.error(t('gamesLibrary.tts.error'));
      };
      
      await audio.play();
    } catch (error) {
      console.error('VITS playback error:', error);
      setIsLoading(false);
      toast.error(t('gamesLibrary.tts.error'));
    }
  };

  // Play with Voxtral TTS (Mistral Cloud)
  const playWithVoxtral = async (textToSpeak: string) => {
    setIsLoading(true);

    try {
      const voxtralVoiceId = getVoxtralVoiceId(selectedVoiceId, currentLang);

      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
      const { data: { session } } = await supabase.auth.getSession();

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'apikey': anonKey,
      };
      if (session?.access_token) {
        headers['Authorization'] = `Bearer ${session.access_token}`;
      }

      const fetchResponse = await fetch(`${supabaseUrl}/functions/v1/ai-assistant`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          type: 'voxtral_tts',
          tts_text: textToSpeak,
          tts_voice: voxtralVoiceId,
          tts_speed: 1.0,
          context: { event_type: 'other', honoree_name: '', participant_count: 0 },
        }),
      });

      if (!fetchResponse.ok) {
        const errData = await fetchResponse.text();
        console.error('Voxtral TTS error:', fetchResponse.status, errData);
        throw new Error('TTS request failed');
      }

      const audioBlob = await fetchResponse.blob();

      const audioUrl = URL.createObjectURL(audioBlob);
      const audio = new Audio(audioUrl);
      audioRef.current = audio;

      audio.volume = isMuted ? 0 : volume / 100;

      audio.onplay = () => {
        setIsLoading(false);
        setIsPlaying(true);
        setIsPaused(false);
      };

      audio.ontimeupdate = () => {
        if (audio.duration) {
          setProgress((audio.currentTime / audio.duration) * 100);
        }
      };

      audio.onended = () => {
        setIsPlaying(false);
        setIsPaused(false);
        setProgress(100);
        URL.revokeObjectURL(audioUrl);
        setTimeout(() => setProgress(0), 1000);
      };

      audio.onerror = () => {
        setIsLoading(false);
        setIsPlaying(false);
        URL.revokeObjectURL(audioUrl);
        toast.error(t('gamesLibrary.tts.error'));
      };

      await audio.play();
    } catch (error) {
      console.error('Voxtral playback error:', error);
      setIsLoading(false);
      toast.error(t('gamesLibrary.tts.error'));
    }
  };

  // Play with Web Speech API
  const playWithWebSpeech = (textToSpeak: string) => {
    if (!synthRef.current) {
      toast.error(t('gamesLibrary.tts.notSupported'));
      return;
    }

    if (isPaused && utteranceRef.current) {
      synthRef.current.resume();
      setIsPaused(false);
      setIsPlaying(true);
      return;
    }

    synthRef.current.cancel();
    setIsLoading(true);
    
    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    
    const voice = getBestWebSpeechVoice();
    if (voice) {
      utterance.voice = voice;
    }
    
    utterance.lang = speechLang;
    utterance.rate = 0.9;
    utterance.pitch = 1;
    utterance.volume = isMuted ? 0 : volume / 100;
    
    utterance.onstart = () => {
      setIsLoading(false);
      setIsPlaying(true);
      setIsPaused(false);
      
      const estimatedDuration = textToSpeak.length * 60;
      let elapsed = 0;
      
      progressIntervalRef.current = setInterval(() => {
        elapsed += 100;
        const newProgress = Math.min((elapsed / estimatedDuration) * 100, 99);
        setProgress(newProgress);
      }, 100);
    };
    
    utterance.onend = () => {
      setIsPlaying(false);
      setIsPaused(false);
      setProgress(100);
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
      setTimeout(() => setProgress(0), 1000);
    };
    
    utterance.onerror = (event) => {
      console.error("Speech error:", event);
      setIsLoading(false);
      setIsPlaying(false);
      setIsPaused(false);
      if (event.error !== "interrupted") {
        toast.error(t('gamesLibrary.tts.error'));
      }
    };
    
    utteranceRef.current = utterance;
    synthRef.current.speak(utterance);
  };

  const handlePlay = useEventCallback(async () => {
    const cleanedText = cleanTextForSpeech(text);

    // Voxtral cloud voice - call Mistral API via Supabase
    if (isVoxtral) {
      playWithVoxtral(cleanedText);
      return;
    }

    // Local neural voice - download if needed, then play
    if (isNeural && vitsModule) {
      if (!isModelReady) {
        setDownloadProgress(0);

        try {
          await vitsModule.download(selectedVoiceId as Parameters<typeof vitsModule.download>[0], (progress: { loaded: number; total: number }) => {
            const percent = Math.round((progress.loaded / progress.total) * 100);
            setDownloadProgress(percent);
          });

          setIsModelReady(true);
          setDownloadProgress(null);
          toast.success(t('gamesLibrary.tts.modelReady'));

          playWithVITS(cleanedText);
        } catch (error) {
          console.error('Failed to download model:', error);
          setDownloadProgress(null);
          toast.error(t('gamesLibrary.tts.downloadError'));
        }
      } else {
        playWithVITS(cleanedText);
      }
    } else {
      // Standard voice - use Web Speech API
      playWithWebSpeech(cleanedText);
    }
  });

  const handlePause = () => {
    if (audioRef.current && (isNeural || isVoxtral)) {
      audioRef.current.pause();
      setIsPaused(true);
      setIsPlaying(false);
    } else if (synthRef.current && isPlaying) {
      synthRef.current.pause();
      setIsPaused(true);
      setIsPlaying(false);
    }
  };

  const handleResume = () => {
    if (audioRef.current && (isNeural || isVoxtral)) {
      audioRef.current.play();
      setIsPaused(false);
      setIsPlaying(true);
    } else if (synthRef.current) {
      synthRef.current.resume();
      setIsPaused(false);
      setIsPlaying(true);
    }
  };

  const handleStop = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (synthRef.current) {
      synthRef.current.cancel();
    }
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
    }
    setIsPlaying(false);
    setIsPaused(false);
    setProgress(0);
  };

  const handleSkipSection = () => {
    if (sections.length <= 1) return;
    
    handleStop();
    const nextSection = (currentSection + 1) % sections.length;
    setCurrentSection(nextSection);
    
    const sectionText = cleanTextForSpeech(
      (sectionHeaders[nextSection] || "") + " " + sections[nextSection]
    );
    
    setTimeout(() => {
      if (isVoxtral) {
        playWithVoxtral(sectionText);
      } else if (isNeural && isModelReady && vitsModule) {
        playWithVITS(sectionText);
      } else {
        playWithWebSpeech(sectionText);
      }
    }, 100);
  };

  const handleVolumeChange = (newVolume: number) => {
    setVolume(newVolume);
    setIsMuted(newVolume === 0);
    
    if (audioRef.current) {
      audioRef.current.volume = newVolume / 100;
    }
  };

  const toggleMute = () => {
    const newMuted = !isMuted;
    setIsMuted(newMuted);
    
    if (audioRef.current) {
      audioRef.current.volume = newMuted ? 0 : volume / 100;
    }
  };

  const isSupported = typeof window !== "undefined" && "speechSynthesis" in window;

  if (!isSupported) {
    return (
      <div className="text-sm text-muted-foreground text-center p-4">
        {t('gamesLibrary.tts.notSupported')}
      </div>
    );
  }

  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reducedMotion ? 0 : 10 }}
      className={cn(
        "rounded-[20px] bg-card border border-border",
        compact ? "p-3" : "p-4"
      )}
    >
      {/* Header with Voice Selection */}
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <AudioLines className="w-4 h-4 text-primary" />
        <span className="text-sm font-medium text-foreground">
          {t('gamesLibrary.tts.title')}
        </span>
        
        {/* Engine Badge */}
        {isVoxtral && (
          <Badge variant="secondary" className="text-xs gap-1 bg-secondary text-primary border-0">
            <Sparkles className="w-3 h-3" />
            Voxtral AI
          </Badge>
        )}
        {isNeural && !isVoxtral && (
          <Badge variant="secondary" className="text-xs gap-1 bg-secondary text-primary border-0">
            <Sparkles className="w-3 h-3" />
            Neural
          </Badge>
        )}
      </div>

      {/* Voice Selection Dropdown */}
      <div className="mb-3">
        <Select value={selectedVoiceId} onValueChange={handleVoiceChange}>
          <SelectTrigger aria-label={t("gamesLibrary.tts.selectVoice")} className="w-full min-h-12 text-sm bg-background border-input">
            <SelectValue placeholder={t('gamesLibrary.tts.selectVoice')}>
              {selectedVoice && (
                <span className="flex items-center gap-2">
                  {selectedVoice.engine === 'neural' && <Sparkles className="w-3 h-3 text-primary" />}
                  {selectedVoice.name}
                </span>
              )}
            </SelectValue>
          </SelectTrigger>
          <SelectContent className="bg-popover border-border z-50">
            {availableVoices.map((voice) => (
              <SelectItem key={voice.id} value={voice.id}>
                <div className="flex items-center gap-2">
                  {voice.engine === 'voxtral' && <Sparkles className="w-3 h-3 text-primary" />}
                  {voice.engine === 'neural' && <Sparkles className="w-3 h-3 text-primary" />}
                  <span className={voice.engine === 'voxtral' ? 'font-medium' : ''}>{voice.name}</span>
                  <span className="text-xs text-muted-foreground ml-auto">
                    {voice.quality === 'high' ? '★★★' : voice.quality === 'medium' ? '★★' : '★'}
                  </span>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Model Info (for local neural voices not yet downloaded) */}
      {isNeural && !isVoxtral && !isModelReady && downloadProgress === null && (
        <div className="mb-3 p-2 rounded-lg bg-primary/5 border border-primary/20">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Sparkles className="w-3 h-3 text-primary" />
            <span>{t('gamesLibrary.tts.firstTimeDownload')}</span>
          </div>
        </div>
      )}

      {/* Download Progress */}
      {downloadProgress !== null && (
        <div className="mb-3 p-2 rounded-lg bg-primary/10 border border-primary/30">
          <div className="flex items-center gap-2 mb-2">
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
            <span className="text-sm font-medium text-foreground">
              {t('gamesLibrary.tts.loadingVoice')} {downloadProgress}%
            </span>
          </div>
          <Progress value={downloadProgress} className="h-2" />
        </div>
      )}

      {/* Progress Bar */}
      <div className="relative h-2 rounded-full bg-muted overflow-hidden mb-3">
        <motion.div
          className="absolute inset-y-0 left-0 bg-gradient-to-r from-primary to-primary/70 rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: reducedMotion ? 0 : 0.1 }}
        />
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          {/* Play/Pause Button */}
          <motion.div whileTap={reducedMotion ? undefined : { scale: 0.95 }}>
            {isLoading ? (
              <Button size="icon" variant="ghost" disabled aria-label={t("common.loading")} className="h-12 w-12">
                <Loader2 className="w-5 h-5 animate-spin" />
              </Button>
            ) : isPlaying ? (
              <Button 
                size="icon" 
                variant="ghost" 
                aria-label={t("gamesLibrary.tts.pause")}
                onClick={handlePause}
                className="h-12 w-12 text-secondary-foreground hover:text-secondary-foreground/80 hover:bg-secondary/50"
              >
                <Pause className="w-5 h-5" />
              </Button>
            ) : isPaused ? (
              <Button 
                size="icon" 
                variant="ghost" 
                aria-label={t("games.play.resume")}
                onClick={handleResume}
                className="h-12 w-12 text-primary hover:text-primary/80 hover:bg-primary/10"
              >
                <Play className="w-5 h-5" />
              </Button>
            ) : (
              <Button 
                size="icon" 
                variant="ghost" 
                aria-label={t("gamesLibrary.tts.start")}
                onClick={handlePlay}
                disabled={downloadProgress !== null}
                className="h-12 w-12 text-primary hover:text-primary/80 hover:bg-primary/10"
              >
                <Play className="w-5 h-5" />
              </Button>
            )}
          </motion.div>

          {/* Stop Button */}
          <Button 
            size="icon" 
            variant="ghost" 
            aria-label={t("gamesLibrary.tts.stop")}
            onClick={handleStop}
            disabled={!isPlaying && !isPaused}
            className="h-12 w-12"
          >
            <Square className="w-4 h-4" />
          </Button>

          {/* Skip Section Button */}
          {sections.length > 1 && (
            <Button 
              size="icon" 
              variant="ghost" 
              aria-label={t("gamesLibrary.tts.nextSection")}
              onClick={handleSkipSection}
              className="h-12 w-12"
              title={t('gamesLibrary.tts.nextSection')}
            >
              <SkipForward className="w-4 h-4" />
            </Button>
          )}
        </div>

        {/* Volume Control */}
        <div className="flex items-center gap-2 flex-1 min-w-[132px] max-w-[176px]">
          <Button
            size="icon"
            variant="ghost"
            aria-label={t("native.ideas.discovery.mute")}
            aria-pressed={isMuted}
            onClick={toggleMute}
            className="h-12 w-12 shrink-0"
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-muted-foreground" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </Button>
          
          <input
            type="range"
            aria-label={t("native.ideas.discovery.volume")}
            value={isMuted ? 0 : volume}
            onChange={event => handleVolumeChange(event.currentTarget.valueAsNumber)}
            max={100}
            step={5}
            className="h-12 min-w-0 flex-1 accent-primary"
          />
        </div>
      </div>

      {/* Section indicator */}
      {sections.length > 1 && (
        <div className="mt-3 flex gap-1 justify-center">
          {sections.map((_, idx) => (
            <div
              key={idx}
              className={cn(
                "w-2 h-2 rounded-full transition-colors",
                idx === currentSection ? "bg-primary" : "bg-muted"
              )}
            />
          ))}
        </div>
      )}
    </motion.div>
  );
};
