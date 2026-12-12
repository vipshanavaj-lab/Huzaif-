import { MissionId, SubtitlePayload, VoiceLanguage } from '../types/game';
import { soundEngine } from './soundEngine';

export type VoiceProfileKey =
  | 'narrator'
  | 'optimum_guide'
  | 'optimum_hero'
  | 'academy_instructor'
  | 'admin'
  | 'dr_vance'
  | 'kira'
  | 'mercer'
  | 'lyra'
  | 'aria';

export type MicPermissionState = 'prompt' | 'granted' | 'denied' | 'unsupported';

interface VoiceProfile {
  pitch: number;
  rate: number;
}

const VOICE_PROFILES: Record<VoiceProfileKey, VoiceProfile> = {
  narrator: { pitch: 0.94, rate: 1.0 },
  optimum_guide: { pitch: 1.08, rate: 1.03 },
  optimum_hero: { pitch: 1.04, rate: 1.02 },
  academy_instructor: { pitch: 1.09, rate: 0.96 },
  admin: { pitch: 0.72, rate: 0.94 },
  dr_vance: { pitch: 0.88, rate: 0.98 },
  kira: { pitch: 1.16, rate: 1.08 },
  mercer: { pitch: 0.84, rate: 0.96 },
  lyra: { pitch: 1.12, rate: 1.0 },
  aria: { pitch: 1.04, rate: 1.0 },
};

const MISSION_BRIEFINGS: Record<
  MissionId,
  { en: string; hi: string; speaker: string; accent: string; profile: VoiceProfileKey }
> = {
  m1_rlnc: {
    speaker: 'Flash',
    accent: '#38bdf8',
    profile: 'admin',
    en: 'Agent, Optimum Flight Zero-One is landing at Optimum International Airport. Get into a car, drive to the airport, pick me up, and escort me to Admin Headquarters.',
    hi: 'एजेंट, ऑप्टिमम फ़्लाइट ज़ीरो-वन ऑप्टिमम इंटरनेशनल एयरपोर्ट पर उतर रही है। कार लें, एयरपोर्ट पहुँचें, मुझे पिक करें और एडमिन मुख्यालय तक ले चलें।',
  },
  m2_mump2p: {
    speaker: 'Flash',
    accent: '#38bdf8',
    profile: 'admin',
    en: 'Agent, pick me up outside Admin Headquarters in a car and drive me to the Optimum Campaign Plaza.',
    hi: 'एजेंट, एडमिन मुख्यालय के बाहर कार लेकर मुझे पिक करें और ऑप्टिमम कैम्पेन प्लाज़ा तक छोड़ें।',
  },
  m3_theatre: {
    speaker: 'Flash',
    accent: '#38bdf8',
    profile: 'admin',
    en: 'We are going together to watch an important Optimum presentation. Meet me outside Admin Headquarters in the convertible and drive us to OPTIMUM THEATRE!',
    hi: 'हम साथ में ऑप्टिमम का एक महत्वपूर्ण प्रेजेंटेशन देखने जा रहे हैं। कन्वर्टिबल कार लेकर मुझे पिक करें और ऑप्टिमम थिएटर चलें!',
  },
  m3_deram: {
    speaker: 'SysOp Mercer',
    accent: '#10b981',
    profile: 'mercer',
    en: 'Agent, our distributed memory system is overloaded. Restore the memory resources.',
    hi: 'एजेंट, हमारा डिस्ट्रीब्यूटेड मेमोरी सिस्टम ओवरलोड हो गया है। मेमोरी संसाधनों को तुरंत संतुलित और बहाल करें।',
  },
  m4_derom: {
    speaker: 'Archivist Lyra',
    accent: '#a855f7',
    profile: 'lyra',
    en: 'Agent, the digital archive is under threat. Recover the correct stored files.',
    hi: 'एजेंट, डिजिटल आर्काइव खतरे में है। सुरक्षा प्रणाली पार करें और सही सुरक्षित फ़ाइलें वापस लाएँ।',
  },
  m5_memory_layer: {
    speaker: 'Commander Aria',
    accent: '#84cc16',
    profile: 'aria',
    en: 'Agent, all memory nodes have lost synchronization. Restore the central network.',
    hi: 'एजेंट, सभी मेमोरी नोड्स का सिंक्रोनाइज़ेशन टूट गया है। केंद्रीय ऑप्टिमम नेटवर्क को बहाल करें।',
  },
  m6_final_hq: {
    speaker: 'Commander Aria',
    accent: '#38bdf8',
    profile: 'aria',
    en: 'All memory nodes are converging at Optimum Headquarters.',
    hi: 'सभी मेमोरी नोड्स ऑप्टिमम मुख्यालय में जुड़ रहे हैं।',
  },
};

export interface GuideCommandResult {
  action:
    | 'greet'
    | 'open_map'
    | 'close_map'
    | 'show_missions'
    | 'start_mission'
    | 'enter_vehicle'
    | 'exit_vehicle'
    | 'next_objective'
    | 'explain_rlnc'
    | 'explain_mump2p'
    | 'explain_deram'
    | 'explain_derom'
    | 'explain_memory_layer'
    | 'open_garage'
    | 'toggle_day_night'
    | 'set_lang_hi'
    | 'set_lang_en'
    | 'unknown';
  replyEn: string;
  replyHi: string;
}

type SpeechRecognitionCtor = new () => {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

class VoiceEngine {
  private lang: VoiceLanguage = 'en';
  private voiceMuted = false;
  private subtitleListeners = new Set<(sub: SubtitlePayload | null) => void>();
  private speakingListeners = new Set<(speaking: boolean) => void>();
  private isCurrentlySpeaking = false;
  private lectureEndTimer: number | null = null;
  private lectureSessionId = 0;
  private lecturePaused = false;
  private lectureRemainingMs = 0;
  private lectureStartedAt = 0;
  private activeLecturePayload: {
    speaker: string;
    text: string;
    accent: string;
    lang: VoiceLanguage;
    onSegmentComplete?: () => void;
    finish: () => void;
  } | null = null;
  private lastLecturePayload: {
    speaker: string;
    text: string;
    accent: string;
    lang: VoiceLanguage;
    onSegmentComplete?: () => void;
  } | null = null;
  private subtitleTimer: number | null = null;
  private subtitleId = 0;
  private activeRecognition: InstanceType<SpeechRecognitionCtor> | null = null;

  public getLanguage(): VoiceLanguage {
    return this.lang;
  }

  public setLanguage(lang: VoiceLanguage) {
    this.lang = lang;
  }

  public isVoiceMuted(): boolean {
    return this.voiceMuted;
  }

  public isSpeaking(): boolean {
    return this.isCurrentlySpeaking;
  }

  public subscribeSpeaking(cb: (speaking: boolean) => void): () => void {
    this.speakingListeners.add(cb);
    cb(this.isCurrentlySpeaking);
    return () => {
      this.speakingListeners.delete(cb);
    };
  }

  private setSpeakingState(val: boolean) {
    if (this.isCurrentlySpeaking === val) return;
    this.isCurrentlySpeaking = val;
    this.speakingListeners.forEach((cb) => cb(val));
  }

  public setVoiceMuted(muted: boolean) {
    this.voiceMuted = muted;
    if (muted) {
      this.stopSpeaking();
    }
  }

  public subscribeSubtitles(cb: (sub: SubtitlePayload | null) => void): () => void {
    this.subtitleListeners.add(cb);
    return () => {
      this.subtitleListeners.delete(cb);
    };
  }

  private emitSubtitle(speaker: string, text: string, accent: string, durationMs = 5200) {
    this.subtitleId += 1;
    const payload: SubtitlePayload = {
      id: this.subtitleId,
      speaker,
      text,
      accent,
    };
    this.subtitleListeners.forEach((cb) => cb(payload));
    if (this.subtitleTimer) {
      window.clearTimeout(this.subtitleTimer);
    }
    this.subtitleTimer = window.setTimeout(() => {
      this.subtitleListeners.forEach((cb) => cb(null));
    }, durationMs);
  }

  public clearSubtitle() {
    if (this.subtitleTimer) {
      window.clearTimeout(this.subtitleTimer);
      this.subtitleTimer = null;
    }
    this.subtitleListeners.forEach((cb) => cb(null));
  }

  public stopSpeaking() {
    this.lectureSessionId += 1;
    this.lecturePaused = false;
    this.lectureRemainingMs = 0;
    this.activeLecturePayload = null;
    if (this.lectureEndTimer) {
      window.clearTimeout(this.lectureEndTimer);
      this.lectureEndTimer = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser speech cancel edge cases
      }
    }
    this.setSpeakingState(false);
    soundEngine.setVoiceDucking(false);
  }

  private pickVoice(lang: VoiceLanguage, profile: VoiceProfileKey): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;

    if (lang === 'hi') {
      const hiVoice = voices.find((v) => v.lang.toLowerCase().startsWith('hi'));
      if (hiVoice) return hiVoice;
    }

    const enVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
    const pool = enVoices.length ? enVoices : voices;

    const femalePref =
      profile === 'academy_instructor' ||
      profile === 'kira' ||
      profile === 'lyra' ||
      profile === 'aria' ||
      profile === 'optimum_guide';
    const matched = pool.find((v) =>
      femalePref
        ? /female|samantha|victoria|karen|zira|google uk english female|google us english|aria|serena|moira|tessa/i.test(
            v.name
          )
        : /male|daniel|alex|david|google uk english male|mark/i.test(v.name)
    );
    return matched ?? pool[0] ?? null;
  }

  public speak(
    speaker: string,
    text: string,
    profile: VoiceProfileKey = 'narrator',
    accent = '#38bdf8',
    overrideLang?: VoiceLanguage
  ) {
    const activeLang = overrideLang ?? this.lang;
    const estDuration = Math.min(8500, Math.max(3200, text.length * 62));
    this.emitSubtitle(speaker, text, accent, estDuration);

    if (this.voiceMuted || soundEngine.isMuted()) {
      this.setSpeakingState(false);
      return;
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      soundEngine.playVoiceChime();
      this.setSpeakingState(false);
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const prof = VOICE_PROFILES[profile];
      utter.pitch = prof.pitch;
      utter.rate = prof.rate;
      utter.lang = activeLang === 'hi' ? 'hi-IN' : 'en-US';
      const voice = this.pickVoice(activeLang, profile);
      if (voice) utter.voice = voice;

      utter.onstart = () => {
        soundEngine.setVoiceDucking(true);
        this.setSpeakingState(true);
      };
      utter.onend = () => {
        soundEngine.setVoiceDucking(false);
        this.setSpeakingState(false);
      };
      utter.onerror = () => {
        soundEngine.setVoiceDucking(false);
        this.setSpeakingState(false);
      };

      soundEngine.setVoiceDucking(true);
      this.setSpeakingState(true);
      window.speechSynthesis.speak(utter);
    } catch {
      soundEngine.setVoiceDucking(false);
      this.setSpeakingState(false);
      soundEngine.playVoiceChime();
    }
  }

  /**
   * Speaks an Academy instructor narration segment with synchronized subtitles and completion callback,
   * supporting seamless Play / Pause / Resume / Replay / Mute / Language switching across browsers.
   */
  public speakAcademySegment(
    speaker: string,
    text: string,
    accent: string,
    lang: VoiceLanguage,
    onSegmentComplete?: () => void
  ): () => void {
    this.stopSpeaking();
    const session = ++this.lectureSessionId;
    const estMs = Math.min(12500, Math.max(4200, text.length * 64));
    this.lecturePaused = false;
    this.lectureStartedAt = Date.now();
    this.lectureRemainingMs = estMs;
    this.emitSubtitle(speaker, text, accent, estMs + 800);

    const finish = () => {
      if (this.lectureSessionId !== session || this.lecturePaused) return;
      if (this.lectureEndTimer) {
        window.clearTimeout(this.lectureEndTimer);
        this.lectureEndTimer = null;
      }
      this.activeLecturePayload = null;
      soundEngine.setVoiceDucking(false);
      this.setSpeakingState(false);
      onSegmentComplete?.();
    };

    this.activeLecturePayload = {
      speaker,
      text,
      accent,
      lang,
      onSegmentComplete,
      finish,
    };
    this.lastLecturePayload = {
      speaker,
      text,
      accent,
      lang,
      onSegmentComplete,
    };

    if (this.voiceMuted || soundEngine.isMuted() || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.setSpeakingState(true);
      this.lectureEndTimer = window.setTimeout(finish, estMs);
      return () => {
        if (this.lectureSessionId === session) {
          this.stopSpeaking();
        }
      };
    }

    try {
      const utter = new SpeechSynthesisUtterance(text);
      const prof = VOICE_PROFILES.academy_instructor;
      utter.pitch = prof.pitch;
      utter.rate = prof.rate;
      utter.lang = lang === 'hi' ? 'hi-IN' : 'en-US';
      const voice = this.pickVoice(lang, 'academy_instructor');
      if (voice) utter.voice = voice;

      utter.onstart = () => {
        if (this.lectureSessionId !== session) return;
        soundEngine.setVoiceDucking(true);
        this.setSpeakingState(true);
      };
      utter.onend = () => {
        if (this.lecturePaused) return;
        finish();
      };
      utter.onerror = () => {
        if (this.lecturePaused) return;
        finish();
      };

      soundEngine.setVoiceDucking(true);
      this.setSpeakingState(true);
      window.speechSynthesis.speak(utter);

      // Fallback timer in case a browser/Android WebView skips speechSynthesis.onend
      this.lectureRemainingMs = estMs + 2800;
      this.lectureEndTimer = window.setTimeout(finish, this.lectureRemainingMs);
    } catch {
      this.setSpeakingState(false);
      this.lectureEndTimer = window.setTimeout(finish, estMs);
    }

    return () => {
      if (this.lectureSessionId === session) {
        this.stopSpeaking();
      }
    };
  }

  public pauseAcademySpeech() {
    if (!this.activeLecturePayload || this.lecturePaused) return;
    this.lecturePaused = true;
    const elapsed = Date.now() - this.lectureStartedAt;
    this.lectureRemainingMs = Math.max(1200, this.lectureRemainingMs - elapsed);
    if (this.lectureEndTimer) {
      window.clearTimeout(this.lectureEndTimer);
      this.lectureEndTimer = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        if (window.speechSynthesis.speaking) {
          window.speechSynthesis.pause();
        }
      } catch {
        // Ignore pause edge cases on Android WebView
      }
    }
    soundEngine.setVoiceDucking(false);
    this.setSpeakingState(false);
  }

  public resumeAcademySpeech() {
    if (!this.activeLecturePayload || !this.lecturePaused) return;
    const payload = this.activeLecturePayload;
    this.lecturePaused = false;
    this.lectureStartedAt = Date.now();

    if (
      !this.voiceMuted &&
      !soundEngine.isMuted() &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      window.speechSynthesis.paused
    ) {
      try {
        window.speechSynthesis.resume();
        soundEngine.setVoiceDucking(true);
        this.setSpeakingState(true);
        this.lectureEndTimer = window.setTimeout(payload.finish, this.lectureRemainingMs);
        return;
      } catch {
        // Fall through to clean restart if native resume fails
      }
    }

    // Muted mode timer resume or mobile WebView fallback
    if (this.voiceMuted || soundEngine.isMuted()) {
      this.setSpeakingState(true);
      this.lectureEndTimer = window.setTimeout(payload.finish, this.lectureRemainingMs);
    } else {
      this.speakAcademySegment(
        payload.speaker,
        payload.text,
        payload.accent,
        payload.lang,
        payload.onSegmentComplete
      );
    }
  }

  public repeatLastAcademySpeech(): boolean {
    const prev = this.lastLecturePayload;
    if (!prev) return false;
    this.speakAcademySegment(
      prev.speaker,
      prev.text,
      prev.accent,
      prev.lang,
      prev.onSegmentComplete
    );
    return true;
  }

  public profileForSpeaker(speaker: string): VoiceProfileKey {
    const s = speaker.toLowerCase();
    if (s.includes('vance')) return 'dr_vance';
    if (s.includes('kira')) return 'kira';
    if (s.includes('mercer')) return 'mercer';
    if (s.includes('lyra')) return 'lyra';
    if (s.includes('aria')) return 'aria';
    if (s.includes('guide') || s.includes('optimum')) return 'optimum_guide';
    return 'narrator';
  }

  public playMissionBriefing(missionId: MissionId) {
    const brief = MISSION_BRIEFINGS[missionId];
    if (!brief) return;
    const text = this.lang === 'hi' ? brief.hi : brief.en;
    this.speak(brief.speaker, text, brief.profile, brief.accent);
  }

  public announceObjective(label: string) {
    const text =
      this.lang === 'hi'
        ? `नया लक्ष्य: ${label}`
        : `New objective: ${label}`;
    this.speak('Mission Narrator', text, 'narrator', '#38bdf8');
  }

  public announceMissionComplete(title: string) {
    const text =
      this.lang === 'hi'
        ? `मिशन सफल! ${title} पूरा हो गया है और सभी सिस्टम सिंक हो चुके हैं।`
        : `Mission accomplished! ${title} is complete and rewards have been credited.`;
    this.speak('Mission Narrator', text, 'narrator', '#10b981');
  }

  public announceMissionFailed(reason: string) {
    const text =
      this.lang === 'hi'
        ? `मिशन विफल। ${reason}`
        : `Mission failed. ${reason}`;
    this.speak('Mission Narrator', text, 'narrator', '#f43f5e');
  }

  public getMicPermissionSupport(): {
    supportedRecognition: boolean;
    supportedMedia: boolean;
  } {
    if (typeof window === 'undefined') {
      return { supportedRecognition: false, supportedMedia: false };
    }
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    return {
      supportedRecognition: Boolean(w.SpeechRecognition || w.webkitSpeechRecognition),
      supportedMedia: Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
    };
  }

  /**
   * Requests microphone permission explicitly on user gesture (never continuous background recording),
   * listens for a single spoken command via Web Speech Recognition, and immediately releases the stream.
   */
  public async listenPushToTalk(callbacks: {
    onPermissionChange: (state: MicPermissionState) => void;
    onTranscript: (text: string) => void;
    onError: (msg: string) => void;
    onDone: () => void;
  }): Promise<void> {
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const RecCtor = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        // Stop raw stream immediately so we never continuously record audio
        stream.getTracks().forEach((t) => t.stop());
        callbacks.onPermissionChange('granted');
      } catch {
        callbacks.onPermissionChange('denied');
        callbacks.onError(
          this.lang === 'hi'
            ? 'माइक्रोफ़ोन अनुमति अस्वीकार की गई। नीचे दिए त्वरित कमांड बटन का उपयोग करें।'
            : 'Microphone permission denied. Allow mic access or tap a quick voice command below.'
        );
        callbacks.onDone();
        return;
      }
    }

    if (!RecCtor) {
      callbacks.onPermissionChange('unsupported');
      callbacks.onError(
        this.lang === 'hi'
          ? 'इस ब्राउज़र में लाइव स्पीच रिकग्निशन उपलब्ध नहीं है। नीचे दिए कमांड बटन दबाएँ।'
          : 'Live speech recognition is unavailable in this browser. Tap any quick command below to talk to Optimum Guide.'
      );
      callbacks.onDone();
      return;
    }

    try {
      this.activeRecognition?.abort();
    } catch {
      // Ignore abort errors
    }

    const recognition = new RecCtor();
    this.activeRecognition = recognition;
    recognition.lang = this.lang === 'hi' ? 'hi-IN' : 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.continuous = false;

    let gotResult = false;
    recognition.onresult = (ev) => {
      gotResult = true;
      const transcript = ev.results?.[0]?.[0]?.transcript ?? '';
      if (transcript.trim()) {
        callbacks.onTranscript(transcript.trim());
      }
    };
    recognition.onerror = (ev) => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        callbacks.onPermissionChange('denied');
      }
      callbacks.onError(
        this.lang === 'hi'
          ? 'आवाज़ स्पष्ट नहीं मिली। कृपया फिर से बोलें या कमांड चुनें।'
          : 'Could not catch that command. Hold or tap Mic and speak clearly, or tap a command chip.'
      );
    };
    recognition.onend = () => {
      this.activeRecognition = null;
      if (!gotResult) {
        callbacks.onDone();
      } else {
        callbacks.onDone();
      }
    };

    try {
      recognition.start();
    } catch {
      this.activeRecognition = null;
      callbacks.onDone();
    }
  }

  public stopListening() {
    try {
      this.activeRecognition?.stop();
    } catch {
      // Ignore stop errors
    }
    this.activeRecognition = null;
  }

  public parseGuideCommand(raw: string): GuideCommandResult {
    const t = raw.toLowerCase().trim();

    if (t.includes('hindi') || t.includes('हिंदी')) {
      return {
        action: 'set_lang_hi',
        replyEn: 'Switching Optimum Guide voice to Hindi.',
        replyHi: 'ऑप्टिमम गाइड की आवाज़ अब हिंदी में सेट कर दी गई है। बताइए, मैं आपकी क्या मदद करूँ?',
      };
    }
    if (t.includes('english') || t.includes('अंग्रेजी')) {
      return {
        action: 'set_lang_en',
        replyEn: 'Optimum Guide voice is now set to English. Ready for your command, Agent.',
        replyHi: 'Optimum Guide voice is now set to English.',
      };
    }

    if (t.includes('rlnc') || t.includes('network coding') || t.includes('आरएलएनसी')) {
      return {
        action: 'explain_rlnc',
        replyEn:
          'RLNC stands for Random Linear Network Coding. Instead of resending lost packets individually, nodes combine data blocks algebraically so any subset of coded packets reconstructs the original data.',
        replyHi:
          'आरएलएनसी का मतलब रैंडम लीनियर नेटवर्क कोडिंग है। खोए हुए पैकेट अलग-अलग दोबारा भेजने के बजाय नोड्स डेटा को मिलाकर भेजते हैं, जिससे पूरा डेटा तुरंत रिकवर हो जाता है।',
      };
    }

    if (t.includes('mump2p') || t.includes('mum') || t.includes('p2p') || t.includes('peer')) {
      return {
        action: 'explain_mump2p',
        replyEn:
          'mump2p is Optimum’s ultra-low-latency peer-to-peer routing layer. It pushes coded message shards across multiple fast peers simultaneously to eliminate bottlenecks.',
        replyHi:
          'मम-पी2पी ऑप्टिमम का सुपर-फ़ास्ट पीयर-टू-पीयर राउटिंग सिस्टम है। यह डेटा को एक साथ कई तेज़ पीयर नोड्स पर भेजकर देरी को खत्म करता है।',
      };
    }

    if (t.includes('deram') || t.includes('ram') || t.includes('डीरैम')) {
      return {
        action: 'explain_deram',
        replyEn:
          'DeRAM is Decentralized Random Access Memory. It pools distributed node RAM across the network so high-speed applications never stall from single-node overload.',
        replyHi:
          'डी-रैम एक विकेंद्रीकृत रैंडम एक्सेस मेमोरी सिस्टम है। यह कई नोड्स की रैम को आपस में जोड़ता है ताकि कोई भी सर्वर ओवरलोड न हो।',
      };
    }

    if (t.includes('derom') || t.includes('rom') || t.includes('archive') || t.includes('डीरोम')) {
      return {
        action: 'explain_derom',
        replyEn:
          'DeROM is Decentralized Read-Only Memory. It stores tamper-proof, cryptographically verified archival records across the Optimum network.',
        replyHi:
          'डी-रोम एक सुरक्षित रीड-ओनली डिजिटल आर्काइव है। यहाँ महत्वपूर्ण डेटा को क्रिप्टोग्राफिक सुरक्षा के साथ अपरिवर्तनीय रूप से संग्रहित किया जाता है।',
      };
    }

    if (t.includes('memory layer') || t.includes('मेमोरी लेयर')) {
      return {
        action: 'explain_memory_layer',
        replyEn:
          'The Memory Layer unifies RLNC, mump2p, DeRAM, and DeROM into a single high-throughput decentralized memory fabric powering all applications at Optimum speed.',
        replyHi:
          'मेमोरी लेयर ऑप्टिमम का केंद्रीय तंत्रिका तंत्र है जो आरएलएनसी, मम-पी2पी, डी-रैम और डी-रोम को एक साथ सिंक्रोनाइज़ करता है।',
      };
    }

    if (t.includes('close map') || t.includes('मैप बंद')) {
      return {
        action: 'close_map',
        replyEn: 'Closing the city map.',
        replyHi: 'शहर का नक्शा बंद किया जा रहा है।',
      };
    }

    if (t.includes('map') || t.includes('मैप') || t.includes('नक्शा')) {
      return {
        action: 'open_map',
        replyEn: 'Opening the Optimum Metropolis full map.',
        replyHi: 'ऑप्टिमम मेट्रोपोलिस का पूरा नक्शा खोला जा रहा है।',
      };
    }

    if (t.includes('show mission') || t.includes('missions') || t.includes('मिशन दिखा')) {
      return {
        action: 'show_missions',
        replyEn: 'Opening your Optimum Story Missions list.',
        replyHi: 'ऑप्टिमम स्टोरी मिशन सूची खोली जा रही है।',
      };
    }

    if (t.includes('start mission') || t.includes('मिशन शुरू')) {
      return {
        action: 'start_mission',
        replyEn: 'Launching your next available story mission!',
        replyHi: 'आपका अगला स्टोरी मिशन शुरू किया जा रहा है!',
      };
    }

    if (t.includes('exit vehicle') || t.includes('leave car') || t.includes('बाहर निकलो')) {
      return {
        action: 'exit_vehicle',
        replyEn: 'Stepping out of the vehicle.',
        replyHi: 'वाहन से बाहर निकल रहे हैं।',
      };
    }

    if (
      t.includes('enter vehicle') ||
      t.includes('get in') ||
      t.includes('drive') ||
      t.includes('गाड़ी')
    ) {
      return {
        action: 'enter_vehicle',
        replyEn: 'Checking nearby vehicle doors for entry.',
        replyHi: 'पास के वाहन के दरवाज़े से अंदर जाने की कोशिश की जा रही है।',
      };
    }

    if (
      t.includes('objective') ||
      t.includes('where') ||
      t.includes('next') ||
      t.includes('लक्ष्य') ||
      t.includes('कहाँ')
    ) {
      return {
        action: 'next_objective',
        replyEn: 'Checking your current GPS objective.',
        replyHi: 'आपके वर्तमान जीपीएस लक्ष्य की जाँच की जा रही है।',
      };
    }

    if (t.includes('garage') || t.includes('outfit')) {
      return {
        action: 'open_garage',
        replyEn: 'Opening the Garage and Mascot Wardrobe.',
        replyHi: 'गैरेज और आउटफिट मेन्यू खोला जा रहा है।',
      };
    }

    if (t.includes('night') || t.includes('day') || t.includes('रात') || t.includes('दिन')) {
      return {
        action: 'toggle_day_night',
        replyEn: 'Toggling city day and night lighting.',
        replyHi: 'शहर का दिन और रात मोड बदला जा रहा है।',
      };
    }

    if (t.includes('hey optimum') || t.includes('hello') || t.includes('optimum') || t.includes('ऑप्टिमम')) {
      return {
        action: 'greet',
        replyEn:
          'Hey Agent! Optimum Guide online. Ask me to open the map, start a mission, locate your next objective, or explain RLNC, mump2p, DeRAM, DeROM, and Memory Layer.',
        replyHi:
          'नमस्ते एजेंट! ऑप्टिमम गाइड तैयार है। आप मुझसे मैप खोलने, मिशन शुरू करने, अगला लक्ष्य बताने या आरएलएनसी, मम-पी2पी, डी-रैम, डी-रोम और मेमोरी लेयर समझाने के लिए कह सकते हैं।',
      };
    }

    return {
      action: 'unknown',
      replyEn:
        'I did not match that command. Try "Hey Optimum", "Open map", "Start mission", "Where is my next objective?", or "Explain RLNC".',
      replyHi:
        'यह कमांड समझ नहीं आया। कृपया बोलें: "हे ऑप्टिमम", "मैप खोलो", "मिशन शुरू करो", या "Explain RLNC"।',
    };
  }
}

export const voiceEngine = new VoiceEngine();
