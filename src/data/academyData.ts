import { AcademyChapterId, VoiceLanguage } from '../types/game';

export interface BilingualText {
  en: string;
  hi: string;
}

export type TeacherFocusTarget = 'player' | 'smartboard' | 'demo';

export interface LectureSegment {
  id: string;
  title: BilingualText;
  narration: BilingualText;
  keyPoint: BilingualText;
  teacherFocus: TeacherFocusTarget;
}

export interface QuizQuestion {
  id: string;
  question: BilingualText;
  choices: [BilingualText, BilingualText, BilingualText, BilingualText];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: BilingualText;
}

export interface AcademyChapter {
  id: AcademyChapterId;
  chapterNumber: number;
  heading: 'OPTIMUM' | 'RLNC' | 'mump2p' | 'DeRAM' | 'DeROM' | 'Memory Layer';
  fullName?: BilingualText;
  accentColor: string;
  accentHex: number;
  badgeName: string;
  xpReward: number;
  summary: BilingualText;
  conceptualNote: BilingualText;
  segments: LectureSegment[];
  demoTitle: BilingualText;
  demoInstruction: BilingualText;
  quiz: [QuizQuestion, QuizQuestion, QuizQuestion, QuizQuestion, QuizQuestion];
}

export const ACADEMY_INSTRUCTOR = {
  name: 'Prof. Muriel Médard',
  role: {
    en: 'Optimum Academy Lead Professor',
    hi: 'ऑप्टिमम एकेडमी मुख्य प्रोफेसर',
  },
  accent: '#38bdf8',
} as const;

export function tBi(text: BilingualText, lang: VoiceLanguage): string {
  return lang === 'hi' ? text.hi : text.en;
}

export const ACADEMY_CHAPTERS: AcademyChapter[] = [
  {
    id: 'optimum',
    chapterNumber: 1,
    heading: 'OPTIMUM',
    accentColor: '#38bdf8',
    accentHex: 0x38bdf8,
    badgeName: 'Optimum Systems Scholar',
    xpReward: 150,
    summary: {
      en: 'Discover how Optimum connects coding, peer routing, distributed working memory, and read-only storage into a unified network memory infrastructure.',
      hi: 'जानें कि कैसे ऑप्टिमम कोडिंग, पीयर राउटिंग, डिस्ट्रीब्यूटेड मेमोरी और रीड-ओनली स्टोरेज को एक एकीकृत नेटवर्क मेमोरी इंफ्रास्ट्रक्चर में जोड़ता है।',
    },
    conceptualNote: {
      en: 'Conceptual 3D Model: This classroom simulation illustrates how Optimum subsystems coordinate conceptually; real deployments run across distributed software nodes.',
      hi: 'वैचारिक 3D मॉडल: यह क्लासरूम सिमुलेशन दर्शाता है कि ऑप्टिमम के घटक सैद्धांतिक रूप से कैसे तालमेल करते हैं; वास्तविक सिस्टम डिस्ट्रीब्यूटेड सॉफ्टवेयर नोड्स पर चलता है।',
    },
    segments: [
      {
        id: 'opt_1',
        title: { en: 'What Is Optimum?', hi: 'ऑप्टिमम क्या है?' },
        teacherFocus: 'player',
        narration: {
          en: 'Welcome to Optimum Academy! Take your seat and look up front. Optimum is a decentralized network memory infrastructure designed to move, store, and access data reliably across distributed networks.',
          hi: 'ऑप्टिमम एकेडमी में आपका स्वागत है! अपनी सीट पर बैठिए और सामने देखिए। ऑप्टिमम एक विकेंद्रीकृत नेटवर्क मेमोरी इंफ्रास्ट्रक्चर है, जो डिस्ट्रीब्यूटेड नेटवर्क में डेटा को भरोसेमंद ढंग से भेजने और सहेजने के लिए बना है।',
        },
        keyPoint: {
          en: 'A unified memory and data-movement architecture for decentralized networks.',
          hi: 'विकेंद्रीकृत नेटवर्क के लिए एक एकीकृत मेमोरी और डेटा-मूवमेंट ढांचा।',
        },
      },
      {
        id: 'opt_2',
        title: { en: 'The Problem It Addresses', hi: 'यह किस समस्या को हल करता है?' },
        teacherFocus: 'smartboard',
        narration: {
          en: 'Look here at the smartboard diagram. Traditional networks suffer when packets drop, single routes clog up, or apps rely on isolated machines for active memory and archival records.',
          hi: 'यहाँ स्मार्टबोर्ड पर देखिए। पारंपरिक नेटवर्क में तब दिक्कत आती है जब डेटा पैकेट खो जाते हैं, एक ही रास्ते पर भीड़ बढ़ जाती है, या ऐप्स अलग-थलग मशीनों पर निर्भर रहते हैं।',
        },
        keyPoint: {
          en: 'Addresses packet loss, routing bottlenecks, and fragmented memory resources.',
          hi: 'पैकेट लॉस, राउटिंग बाधाओं और बिखरे मेमोरी संसाधनों की समस्या को कम करता है।',
        },
      },
      {
        id: 'opt_3',
        title: { en: 'How the Technologies Fit Together', hi: 'तकनीकें एक साथ कैसे काम करती हैं?' },
        teacherFocus: 'demo',
        narration: {
          en: 'Watch the 3D demonstration stage beside me as I link the layers. RLNC codes packets, mump2p routes them across peers, DeRAM manages shared working memory, DeROM preserves read-only records, and the Memory Layer unifies them all.',
          hi: 'मेरे पास लगे 3D स्टेज पर देखिए। आरएलएनसी पैकेट कोड करता है, मम-पी2पी पीयर्स तक डेटा भेजता है, डी-रैम सक्रिय मेमोरी संभालता है, डी-रोम रीड-ओनली रिकॉर्ड सहेजता है, और मेमोरी लेयर सबको जोड़ती है।',
        },
        keyPoint: {
          en: 'Five specialized layers working as one coordinated system.',
          hi: 'पांच विशेष परतें एक समन्वित प्रणाली की तरह मिलकर काम करती हैं।',
        },
      },
      {
        id: 'opt_4',
        title: { en: 'Why Efficient Data Movement Matters', hi: 'कुशल डेटा मूवमेंट क्यों ज़रूरी है?' },
        teacherFocus: 'player',
        narration: {
          en: 'When data reaches peers cleanly and memory stays accessible across nodes, decentralized applications stay responsive even when individual links drop.',
          hi: 'जब डेटा पीयर्स तक साफ पहुंचता है और मेमोरी नोड्स पर उपलब्ध रहती है, तो कुछ लिंक टूटने पर भी नेटवर्क ऐप्स तेज़ और स्थिर रहते हैं।',
        },
        keyPoint: {
          en: 'Reliable data movement and shared memory keep distributed apps resilient.',
          hi: 'विश्वसनीय डेटा मूवमेंट और साझा मेमोरी नेटवर्क को लचीला बनाए रखते हैं।',
        },
      },
      {
        id: 'opt_5',
        title: { en: 'Live 3D Infrastructure Demo', hi: 'लाइव 3D इंफ्रास्ट्रक्चर डेमो' },
        teacherFocus: 'demo',
        narration: {
          en: 'Look at the glowing Optimum hub now—every subsystem node is connected and exchanging live packets! You can also tap any node in the 3D model yourself to inspect the data flow.',
          hi: 'अब चमकते ऑप्टिमम हब को देखिए—सभी सबसिस्टम नोड्स जुड़कर लाइव पैकेट भेज रहे हैं! आप चाहें तो 3D मॉडल में किसी भी नोड पर टैप करके भी देख सकते हैं।',
        },
        keyPoint: {
          en: 'All 5 subsystem nodes linked into the unified Optimum core.',
          hi: 'सभी 5 सबसिस्टम नोड्स ऑप्टिमम कोर से जुड़ चुके हैं।',
        },
      },
    ],
    demoTitle: {
      en: 'Optimum Virtual Network Overview',
      hi: 'ऑप्टिमम वर्चुअल नेटवर्क अवलोकन',
    },
    demoInstruction: {
      en: 'Tap each computer & subsystem node in the 3D classroom stage (or use the controls below) to link RLNC, mump2p, DeRAM, DeROM, and Memory Layer.',
      hi: 'आरएलएनसी, मम-पी2पी, डी-रैम, डी-रोम और मेमोरी लेयर को जोड़ने के लिए 3D स्टेज पर प्रत्येक कंप्यूटर और नोड पर टैप करें।',
    },
    quiz: [
      {
        id: 'opt_q1',
        question: {
          en: 'What is the main purpose of Optimum’s architecture?',
          hi: 'ऑप्टिमम की संरचना का मुख्य उद्देश्य क्या है?',
        },
        choices: [
          {
            en: 'Providing a unified network memory and reliable data-movement infrastructure',
            hi: 'एकीकृत नेटवर्क मेमोरी और विश्वसनीय डेटा-मूवमेंट इंफ्रास्ट्रक्चर प्रदान करना',
          },
          {
            en: 'Replacing all computer keyboards with touchscreens',
            hi: 'सभी कंप्यूटर कीबोर्ड को टचस्क्रीन से बदलना',
          },
          {
            en: 'Storing files on only one isolated computer without a network',
            hi: 'बिना नेटवर्क के केवल एक कंप्यूटर पर फ़ाइलें रखना',
          },
          {
            en: 'Deleting old data packets before they arrive',
            hi: 'पहुंचने से पहले पुराने डेटा पैकेट मिटाना',
          },
        ],
        correctIndex: 0,
        explanation: {
          en: 'Optimum combines network coding, peer propagation, and distributed memory layers so data moves and stays accessible across decentralized networks.',
          hi: 'ऑप्टिमम नेटवर्क कोडिंग, पीयर प्रोपेगेशन और डिस्ट्रीब्यूटेड मेमोरी को जोड़कर डेटा को भरोसेमंद ढंग से उपलब्ध रखता है।',
        },
      },
      {
        id: 'opt_q2',
        question: {
          en: 'Which component focuses on mathematically combining packets for recovery?',
          hi: 'डेटा रिकवरी के लिए पैकेट्स को गणितीय रूप से मिलाने पर कौन सा घटक केंद्रित है?',
        },
        choices: [
          { en: 'DeROM', hi: 'डी-रोम (DeROM)' },
          { en: 'RLNC', hi: 'आरएलएनसी (RLNC)' },
          { en: 'A printer spooler', hi: 'प्रिंटर स्पूलर' },
          { en: 'Local screen brightness', hi: 'स्क्रीन ब्राइटनेस' },
        ],
        correctIndex: 1,
        explanation: {
          en: 'RLNC (Random Linear Network Coding) creates linear combinations of packets so missing information can be reconstructed.',
          hi: 'आरएलएनसी पैकेट्स के लीनियर कॉम्बिनेशन बनाता है ताकि खोया हुआ डेटा फिर से बनाया जा सके।',
        },
      },
      {
        id: 'opt_q3',
        question: {
          en: 'Which subsystem handles peer-to-peer communication across connected nodes?',
          hi: 'जुड़े हुए नोड्स के बीच पीयर-टू-पीयर संचार कौन संभालता है?',
        },
        choices: [
          { en: 'mump2p', hi: 'मम-पी2पी (mump2p)' },
          { en: 'DeROM Archive Lock', hi: 'डी-रोम आर्काइव लॉक' },
          { en: 'Battery Charger', hi: 'बैटरी चार्जर' },
          { en: 'Display Monitor', hi: 'डिस्प्ले मॉनिटर' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'mump2p manages peer-to-peer routing and efficient data propagation between connected peers.',
          hi: 'मम-पी2पी जुड़े हुए पीयर्स के बीच डेटा प्रसार और संचार का प्रबंधन करता है।',
        },
      },
      {
        id: 'opt_q4',
        question: {
          en: 'How do DeRAM and DeROM complement each other in the system?',
          hi: 'सिस्टम में डी-रैम और डी-रोम एक-दूसरे के पूरक कैसे हैं?',
        },
        choices: [
          {
            en: 'DeRAM handles active decentralized memory while DeROM preserves read-only stored records',
            hi: 'डी-रैम सक्रिय डिस्ट्रीब्यूटेड मेमोरी संभालता है जबकि डी-रोम रीड-ओनली रिकॉर्ड सुरक्षित रखता है',
          },
          {
            en: 'Both erase each other every second',
            hi: 'दोनों हर सेकंड एक-दूसरे को मिटा देते हैं',
          },
          {
            en: 'DeROM is used only for mouse clicks and DeRAM for speakers',
            hi: 'डी-रोम केवल माउस और डी-रैम स्पीकर के लिए है',
          },
          {
            en: 'They never connect to the Memory Layer',
            hi: 'वे कभी मेमोरी लेयर से नहीं जुड़ते',
          },
        ],
        correctIndex: 0,
        explanation: {
          en: 'DeRAM provides distributed working memory resources, while DeROM provides dependable read-only archival retrieval.',
          hi: 'डी-रैम सक्रिय मेमोरी संसाधन देता है और डी-रोम अपरिवर्तनीय रीड-ओनली संग्रह प्रदान करता है।',
        },
      },
      {
        id: 'opt_q5',
        question: {
          en: 'Why does efficient data movement matter in decentralized networks?',
          hi: 'विकेंद्रीकृत नेटवर्क में कुशल डेटा मूवमेंट क्यों महत्वपूर्ण है?',
        },
        choices: [
          {
            en: 'It helps nodes stay synchronized and keeps applications responsive despite link issues',
            hi: 'यह नोड्स को सिंक रखता है और लिंक समस्या के बावजूद ऐप्स को सुचारू चलाता है',
          },
          {
            en: 'It prevents monitors from turning off',
            hi: 'यह मॉनिटर को बंद होने से रोकता है',
          },
          {
            en: 'It removes the need for any network nodes',
            hi: 'यह किसी भी नेटवर्क नोड की ज़रूरत खत्म कर देता है',
          },
          {
            en: 'It slows packets down intentionally',
            hi: 'यह जानबूझकर पैकेट्स को धीमा करता है',
          },
        ],
        correctIndex: 0,
        explanation: {
          en: 'Smooth packet delivery and accessible distributed memory prevent bottlenecks and single points of delay.',
          hi: 'सुगम पैकेट डिलीवरी और सुलभ मेमोरी नेटवर्क में अवरोध और देरी को रोकते हैं।',
        },
      },
    ],
  },
  {
    id: 'rlnc',
    chapterNumber: 2,
    heading: 'RLNC',
    fullName: {
      en: 'Random Linear Network Coding',
      hi: 'रैंडम लीनियर नेटवर्क कोडिंग',
    },
    accentColor: '#22d3ee',
    accentHex: 0x22d3ee,
    badgeName: 'RLNC Coding Specialist',
    xpReward: 160,
    summary: {
      en: 'Learn how data packets are algebraically mixed into coded packets so destinations can reconstruct missing data without chasing specific lost packets.',
      hi: 'सीखें कि कैसे डेटा पैकेट्स को कोडेड पैकेट में मिलाया जाता है ताकि गंतव्य बिना हर खोए पैकेट का इंतज़ार किए मूल डेटा पुनः बना सके।',
    },
    conceptualNote: {
      en: 'Conceptual 3D Model: Packets A, B, and C use simple linear combinations to demonstrate the idea behind finite-field RLNC equations.',
      hi: 'वैचारिक 3D मॉडल: पैकेट A, B और C सरल कॉम्बिनेशन दिखाते हैं ताकि आरएलएनसी के मूल सिद्धांत को आसानी से समझा जा सके।',
    },
    segments: [
      {
        id: 'rlnc_1',
        title: { en: 'What Are Data Packets?', hi: 'डेटा पैकेट क्या होते हैं?' },
        teacherFocus: 'smartboard',
        narration: {
          en: 'Look at the smartboard and our 3D transmitter on the left. When a computer sends a file across a network, it splits that data into smaller pieces called packets—here shown as Packet A, B, and C.',
          hi: 'स्मार्टबोर्ड और बाईं ओर हमारे 3D ट्रांसमीटर को देखिए। जब कंप्यूटर नेटवर्क पर फ़ाइल भेजता है, तो वह डेटा को छोटे पैकेट A, B और C में बांटता है।',
        },
        keyPoint: {
          en: 'Large data is divided into smaller packets for network travel.',
          hi: 'बड़े डेटा को नेटवर्क यात्रा के लिए छोटे पैकेट्स में बांटा जाता है।',
        },
      },
      {
        id: 'rlnc_2',
        title: { en: 'What Network Coding Means', hi: 'नेटवर्क कोडिंग का क्या अर्थ है?' },
        teacherFocus: 'demo',
        narration: {
          en: 'Now watch the purple encoder ring on the 3D stage! Instead of forwarding raw copies, Random Linear Network Coding blends Packets A, B, and C mathematically into encoded packets traveling simultaneously.',
          hi: 'अब 3D स्टेज पर बैंगनी एनकोडर रिंग को देखिए! सीधे पैकेट भेजने के बजाय, आरएलएनसी पैकेट A, B और C को गणितीय रूप से मिलाकर एक साथ कोडेड पैकेट भेजता है।',
        },
        keyPoint: {
          en: 'RLNC combines packets algebraically rather than sending plain copies.',
          hi: 'आरएलएनसी सादे पैकेट के बजाय गणितीय रूप से मिश्रित पैकेट भेजता है।',
        },
      },
      {
        id: 'rlnc_3',
        title: { en: 'Packet Loss Across Paths', hi: 'रास्ते में पैकेट लॉस की स्थिति' },
        teacherFocus: 'demo',
        narration: {
          en: 'Look closely at that red link on the stage—a packet was dropped mid-flight! In ordinary networks the receiver stalls waiting for a resend, but with RLNC the remaining independent coded packets keep flowing.',
          hi: 'स्टेज पर उस लाल लिंक को देखिए—रास्ते में एक पैकेट खो गया! सामान्य नेटवर्क में डेटा रुक जाता, लेकिन आरएलएनसी में बाकी स्वतंत्र कोडेड पैकेट लगातार पहुंचते रहते हैं।',
        },
        keyPoint: {
          en: 'Any independent encoded packet helps complete the mathematical set.',
          hi: 'कोई भी स्वतंत्र कोडेड पैकेट डेटा पूरा करने में मदद करता है।',
        },
      },
      {
        id: 'rlnc_4',
        title: { en: 'Reconstructing Missing Data', hi: 'खोया डेटा फिर से बनाना' },
        teacherFocus: 'demo',
        narration: {
          en: 'Watch the receiver blocks turn bright green! As soon as enough independent coded packets arrive, the destination solves the linear equations and reconstructs every missing original piece automatically!',
          hi: 'रिसीवर ब्लॉक को हरा चमकते देखिए! पर्याप्त स्वतंत्र कोडेड पैकेट पहुंचते ही गंतव्य समीकरण हल करके पूरा मूल डेटा अपने आप वापस बना लेता है!',
        },
        keyPoint: {
          en: 'Sufficient independent coded packets reconstruct missing data.',
          hi: 'पर्याप्त स्वतंत्र कोडेड पैकेट खोए हुए डेटा को पुनः बना देते हैं।',
        },
      },
    ],
    demoTitle: {
      en: 'RLNC Packet Transmission & Reconstruction',
      hi: 'आरएलएनसी पैकेट ट्रांसमिशन और पुनर्निर्माण',
    },
    demoInstruction: {
      en: 'Run the 3D simulation: 1) Send packets from Source, 2) Encode & simulate Path-2 packet loss, 3) Tap the arrived independent packets to reconstruct missing Block B!',
      hi: '3D सिमुलेशन चलाएँ: 1) स्रोत से पैकेट भेजें, 2) एन्कोड करें और पाथ-2 लॉस देखें, 3) खोए ब्लॉक B को फिर से बनाने के लिए पहुंचे पैकेट्स पर टैप करें!',
    },
    quiz: [
      {
        id: 'rlnc_q1',
        question: {
          en: 'What does RLNC stand for?',
          hi: 'आरएलएनसी (RLNC) का पूरा नाम क्या है?',
        },
        choices: [
          { en: 'Random Linear Network Coding', hi: 'रैंडम लीनियर नेटवर्क कोडिंग (Random Linear Network Coding)' },
          { en: 'Remote Local Node Cable', hi: 'रिमोट लोकल नोड केबल' },
          { en: 'Rapid Light Network Cache', hi: 'रैपिड लाइट नेटवर्क कैश' },
          { en: 'Read-Only Logic Node Control', hi: 'रीड-ओनली लॉजिक नोड कंट्रोल' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'RLNC stands for Random Linear Network Coding.',
          hi: 'RLNC का पूरा नाम Random Linear Network Coding है।',
        },
      },
      {
        id: 'rlnc_q2',
        question: {
          en: 'What are data packets in a network?',
          hi: 'नेटवर्क में डेटा पैकेट क्या होते हैं?',
        },
        choices: [
          {
            en: 'Smaller structured pieces of a larger message or file sent across a network',
            hi: 'नेटवर्क पर भेजे जाने वाले बड़े संदेश या फ़ाइल के छोटे हिस्से',
          },
          { en: 'Physical cooling fans inside a server', hi: 'सर्वर के अंदर लगे कूलिंग फैन' },
          { en: 'Monitors attached to desks', hi: 'डेस्क पर लगे मॉनिटर' },
          { en: 'Passwords written on paper', hi: 'कागज पर लिखे पासवर्ड' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'Networks split larger messages into smaller packets so they can travel efficiently across links.',
          hi: 'नेटवर्क बड़े संदेशों को छोटे पैकेट्स में बांटता है ताकि वे आसानी से भेजे जा सकें।',
        },
      },
      {
        id: 'rlnc_q3',
        question: {
          en: 'What makes RLNC different from simply forwarding original packets?',
          hi: 'सामान्य पैकेट फॉरवर्डिंग से आरएलएनसी कैसे अलग है?',
        },
        choices: [
          {
            en: 'Nodes combine packets linearly into encoded packets',
            hi: 'नोड्स पैकेट्स को गणितीय रूप से मिलाकर कोडेड पैकेट बनाते हैं',
          },
          { en: 'Nodes turn off all network paths', hi: 'नोड्स सभी रास्ते बंद कर देते हैं' },
          { en: 'Packets can only travel in reverse', hi: 'पैकेट केवल उल्टी दिशा में जा सकते हैं' },
          { en: 'Data is compressed into audio beeps', hi: 'डेटा को ऑडियो बीप में बदला जाता है' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'Network coding blends packets algebraically so each packet carries combined information.',
          hi: 'नेटवर्क कोडिंग पैकेट्स को मिलाती है जिससे प्रत्येक पैकेट मिश्रित जानकारी ले जाता है।',
        },
      },
      {
        id: 'rlnc_q4',
        question: {
          en: 'What happens if some packets are lost during RLNC transmission?',
          hi: 'ट्रांसमिशन के दौरान कुछ पैकेट खो जाने पर क्या होता है?',
        },
        choices: [
          {
            en: 'The destination can reconstruct the original data once enough independent encoded packets arrive',
            hi: 'पर्याप्त स्वतंत्र कोडेड पैकेट मिलने पर गंतव्य मूल डेटा फिर से बना सकता है',
          },
          {
            en: 'The entire file becomes permanently unreadable forever',
            hi: 'पूरी फ़ाइल हमेशा के लिए बेकार हो जाती है',
          },
          { en: 'The sender must delete all backups', hi: 'भेजने वाले को सभी बैकअप हटाने पड़ते हैं' },
          { en: 'The network shuts down automatically', hi: 'नेटवर्क अपने आप बंद हो जाता है' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'As long as the receiver gathers enough independent encoded combinations, it solves for the missing packets.',
          hi: 'पर्याप्त स्वतंत्र कोडेड पैकेट प्राप्त होते ही रिसीवर खोए हुए हिस्सों को पुनः प्राप्त कर लेता है।',
        },
      },
      {
        id: 'rlnc_q5',
        question: {
          en: 'Why must encoded packets received at the destination be linearly independent?',
          hi: 'गंतव्य पर प्राप्त कोडेड पैकेट्स का स्वतंत्र होना क्यों आवश्यक है?',
        },
        choices: [
          {
            en: 'Independent packets provide the new equations needed to solve for all original pieces',
            hi: 'स्वतंत्र पैकेट सभी मूल हिस्सों को हल करने के लिए आवश्यक नए समीकरण देते हैं',
          },
          { en: 'To make the cables glow brighter', hi: 'केबल को अधिक चमकाने के लिए' },
          { en: 'So that no two computers can talk', hi: 'ताकि कोई दो कंप्यूटर बात न कर सकें' },
          { en: 'Because independent packets contain no data', hi: 'क्योंकि स्वतंत्र पैकेट में कोई डेटा नहीं होता' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'Duplicate equations do not reveal missing variables; independent combinations allow complete reconstruction.',
          hi: 'एक जैसे समीकरण नई जानकारी नहीं देते; स्वतंत्र कॉम्बिनेशन से ही पूरा डेटा हल होता है।',
        },
      },
    ],
  },
  {
    id: 'mump2p',
    chapterNumber: 3,
    heading: 'mump2p',
    accentColor: '#f59e0b',
    accentHex: 0xf59e0b,
    badgeName: 'mump2p Routing Navigator',
    xpReward: 160,
    summary: {
      en: 'Explore how peer-to-peer nodes connect directly and how optimized multi-peer routing delivers information faster across a distributed network.',
      hi: 'जानें कि पीयर-टू-पीयर नोड्स सीधे कैसे जुड़ते हैं और बेहतर मल्टी-पीयर राउटिंग पूरे नेटवर्क में डेटा को तेजी से कैसे फैलाती है।',
    },
    conceptualNote: {
      en: 'Conceptual 3D Model: This 7-peer virtual city visualizes route selection and propagation behavior conceptually.',
      hi: 'वैचारिक 3D मॉडल: यह 7-पीयर वर्चुअल सिटी राउट चयन और डेटा प्रसार को सरल रूप से दर्शाती है।',
    },
    segments: [
      {
        id: 'mp_1',
        title: { en: 'What Is Peer-to-Peer Networking?', hi: 'पीयर-टू-पीयर नेटवर्किंग क्या है?' },
        teacherFocus: 'player',
        narration: {
          en: 'In a peer-to-peer network, computers—called peers—connect and share data directly with one another instead of forcing every request through one central bottleneck.',
          hi: 'पीयर-टू-पीयर नेटवर्क में कंप्यूटर—जिन्हें पीयर कहा जाता है—एक केंद्रीय सर्वर पर निर्भर होने के बजाय सीधे एक-दूसरे से जुड़कर डेटा साझा करते हैं।',
        },
        keyPoint: {
          en: 'Peers act as both receivers and forwarders of network information.',
          hi: 'पीयर डेटा प्राप्त करने और आगे भेजने—दोनों का काम करते हैं।',
        },
      },
      {
        id: 'mp_2',
        title: { en: 'Slow Direct Bottleneck Route', hi: 'धीमा एकल रास्ता' },
        teacherFocus: 'demo',
        narration: {
          en: 'Watch the red center line on our 3D city model. Sending data along one congested direct path forces packets to crawl slowly one by one while other peers sit idle.',
          hi: 'हमारे 3D शहर मॉडल में लाल सीधी लाइन को देखिए। एक ही व्यस्त रास्ते से डेटा भेजने पर पैकेट बहुत धीरे चलते हैं जबकि बाकी पीयर्स खाली रहते हैं।',
        },
        keyPoint: {
          en: 'Single congested routes force waiting and create bottlenecks.',
          hi: 'एक ही व्यस्त रास्ता नेटवर्क में अवरोध और देरी पैदा करता है।',
        },
      },
      {
        id: 'mp_3',
        title: { en: 'Parallel Multi-Peer Routing', hi: 'समानांतर मल्टी-पीयर राउटिंग' },
        teacherFocus: 'demo',
        narration: {
          en: 'Now watch mump2p switch to the glowing cyan peer mesh! Peers fan data outward across multiple healthy connections in parallel so every peer receives updates far faster.',
          hi: 'अब देखिए कि मम-पी2पी कैसे चमकते सियान पीयर मेश का उपयोग करता है! पीयर्स कई स्वस्थ रास्तों से एक साथ डेटा फैलाते हैं जिससे सभी तक डेटा तेज़ी से पहुंचता है।',
        },
        keyPoint: {
          en: 'Optimized multi-peer fanout reduces hops and avoids congestion.',
          hi: 'अनुकूलित मल्टी-पीयर राउटिंग देरी और भीड़भाड़ कम करती है।',
        },
      },
      {
        id: 'mp_4',
        title: { en: 'Full Mesh Propagation', hi: 'संपूर्ण मेश डेटा प्रसार' },
        teacherFocus: 'smartboard',
        narration: {
          en: 'Look at how the whole network lights up together on both the smartboard and the 3D stage. Multiple connected paths keep traffic flowing smoothly even if one link slows down.',
          hi: 'स्मार्टबोर्ड और 3D स्टेज दोनों पर देखिए कि पूरा नेटवर्क एक साथ रोशन हो गया है। कई जुड़े रास्ते किसी एक लिंक के धीमे होने पर भी डेटा प्रवाह जारी रखते हैं।',
        },
        keyPoint: {
          en: 'Multiple peer routes deliver resilient city-wide propagation.',
          hi: 'मल्टी-पीयर रास्ते पूरे नेटवर्क में सुगम डेटा प्रसार देते हैं।',
        },
      },
    ],
    demoTitle: {
      en: 'mump2p Virtual Network City',
      hi: 'मम-पी2पी वर्चुअल नेटवर्क सिटी',
    },
    demoInstruction: {
      en: 'Choose a routing mode (Single Relay, Chain Route, or mump2p Optimized Mesh) or tap peer nodes in 3D to dispatch packets and compare propagation across all 6 destination peers.',
      hi: 'एक राउटिंग मोड चुनें या 3D में पीयर नोड्स पर टैप करें और देखें कि सभी 6 पीयर्स तक डेटा कितनी कुशलता से पहुंचता है।',
    },
    quiz: [
      {
        id: 'mp_q1',
        question: {
          en: 'What is a "peer" in a peer-to-peer network?',
          hi: 'पीयर-टू-पीयर नेटवर्क में "पीयर" क्या होता है?',
        },
        choices: [
          {
            en: 'A participating node that can both receive and forward data to other nodes',
            hi: 'एक सहभागी नोड जो डेटा प्राप्त और अन्य नोड्स को आगे भेज सकता है',
          },
          { en: 'A screen saver animation', hi: 'स्क्रीन सेवर एनिमेशन' },
          { en: 'An offline USB flash drive', hi: 'ऑफ़लाइन यूएसबी ड्राइव' },
          { en: 'A single master password', hi: 'एकल मास्टर पासवर्ड' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'Peers participate equally in sharing, receiving, and forwarding data across the network.',
          hi: 'पीयर्स डेटा को साझा करने, प्राप्त करने और आगे बढ़ाने में समान भूमिका निभाते हैं।',
        },
      },
      {
        id: 'mp_q2',
        question: {
          en: 'Why can a single long chain of peers slow down propagation?',
          hi: 'पीयर्स की एक लंबी सीधी कतार डेटा प्रसार को धीमा क्यों कर सकती है?',
        },
        choices: [
          {
            en: 'Each peer must wait for the previous hop in line before forwarding',
            hi: 'प्रत्येक पीयर को आगे भेजने से पहले पिछले चरण का इंतज़ार करना पड़ता है',
          },
          { en: 'Because data packets get heavier', hi: 'क्योंकि पैकेट भारी हो जाते हैं' },
          { en: 'Because computers forget their IP addresses', hi: 'क्योंकि कंप्यूटर अपना पता भूल जाते हैं' },
          { en: 'Chains prevent electricity from flowing', hi: 'कतार बिजली रोकती है' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'Sequential hops add delay step after step, whereas parallel peer paths deliver data simultaneously.',
          hi: 'कतार में हर अगला कदम देरी जोड़ता है, जबकि समानांतर रास्ते एक साथ डेटा पहुंचाते हैं।',
        },
      },
      {
        id: 'mp_q3',
        question: {
          en: 'How does optimized peer-to-peer routing (mump2p) improve data propagation?',
          hi: 'अनुकूलित पीयर-टू-पीयर राउटिंग (mump2p) डेटा प्रसार को कैसे बेहतर बनाती है?',
        },
        choices: [
          {
            en: 'It coordinates efficient parallel connections between peers to reduce bottlenecks',
            hi: 'यह भीड़भाड़ कम करने के लिए पीयर्स के बीच कुशल समानांतर कनेक्शन बनाती है',
          },
          { en: 'It disconnects half of the peers', hi: 'यह आधे पीयर्स को डिस्कनेक्ट करती है' },
          { en: 'It sends data only once per hour', hi: 'यह घंटे में केवल एक बार डेटा भेजती है' },
          { en: 'It converts network data into plain text', hi: 'यह डेटा को सादे टेक्स्ट में बदलती है' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'Smart multi-peer paths spread data rapidly across branches instead of relying on one overloaded link.',
          hi: 'स्मार्ट मल्टी-पीयर रास्ते एक ओवरलोडेड लिंक के बजाय कई शाखाओं से डेटा तेजी से फैलाते हैं।',
        },
      },
      {
        id: 'mp_q4',
        question: {
          en: 'In a decentralized peer network, what happens if one connection link slows down?',
          hi: 'विकेंद्रीकृत पीयर नेटवर्क में किसी एक लिंक के धीमे होने पर क्या मदद करता है?',
        },
        choices: [
          {
            en: 'Data can still reach peers through alternative connected paths',
            hi: 'डेटा अन्य जुड़े हुए वैकल्पिक रास्तों से पीयर्स तक पहुंच सकता है',
          },
          { en: 'All computers turn off immediately', hi: 'सभी कंप्यूटर तुरंत बंद हो जाते हैं' },
          { en: 'Stored files automatically change color', hi: 'फ़ाइलों का रंग बदल जाता है' },
          { en: 'Nothing can ever travel again', hi: 'फिर कोई डेटा यात्रा नहीं कर सकता' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'Multiple peer routes give the network alternate paths around slow or congested links.',
          hi: 'कई पीयर रास्ते नेटवर्क को धीमे या व्यस्त लिंक से बचने के वैकल्पिक मार्ग देते हैं।',
        },
      },
      {
        id: 'mp_q5',
        question: {
          en: 'What did you observe when switching from a single congested relay to an optimized multi-peer mesh?',
          hi: 'एकल रिले से ऑप्टिमाइज़्ड मल्टी-पीयर मेश पर स्विच करने पर क्या देखा गया?',
        },
        choices: [
          {
            en: 'More peers received packets concurrently with fewer bottlenecks',
            hi: 'अधिक पीयर्स को कम अवरोध के साथ एक साथ पैकेट मिले',
          },
          { en: 'Zero peers received any packets', hi: 'किसी भी पीयर को पैकेट नहीं मिला' },
          { en: 'Only the source node stayed lit', hi: 'केवल स्रोत नोड ही रोशन रहा' },
          { en: 'Packets traveled backward out of the city', hi: 'पैकेट शहर से बाहर चले गए' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'Sharing traffic across healthy peer links lets updates propagate cleanly throughout the network.',
          hi: 'स्वस्थ पीयर लिंक्स पर ट्रैफ़िक बांटने से पूरे नेटवर्क में डेटा जल्दी फैलता है।',
        },
      },
    ],
  },
  {
    id: 'deram',
    chapterNumber: 4,
    heading: 'DeRAM',
    fullName: {
      en: 'Decentralized RAM',
      hi: 'डीसेंट्रलाइज़्ड रैम (विकेंद्रीकृत रैम)',
    },
    accentColor: '#10b981',
    accentHex: 0x10b981,
    badgeName: 'DeRAM Memory Architect',
    xpReward: 170,
    summary: {
      en: 'Understand active working memory (RAM), how decentralized memory pools organize resources across nodes, and why balanced allocation keeps access reliable.',
      hi: 'समझें कि सक्रिय मेमोरी (RAM) क्या है, विकेंद्रीकृत मेमोरी संसाधन कैसे व्यवस्थित होते हैं और संतुलित आवंटन क्यों ज़रूरी है।',
    },
    conceptualNote: {
      en: 'Conceptual 3D Model: Four memory towers visualize block allocation, usage levels, and retrieval requests conceptually.',
      hi: 'वैचारिक 3D मॉडल: चार मेमोरी टावर ब्लॉक आवंटन, उपयोग स्तर और डेटा प्राप्ति को सरल रूप में दर्शाते हैं।',
    },
    segments: [
      {
        id: 'dr_1',
        title: { en: 'What Is RAM?', hi: 'रैम (RAM) क्या है?' },
        teacherFocus: 'smartboard',
        narration: {
          en: 'Look up at the smartboard. RAM—Random Access Memory—is the fast, active workspace a computer uses to hold data that running programs need right now.',
          hi: 'स्मार्टबोर्ड पर देखिए। रैम यानी रैंडम एक्सेस मेमोरी कंप्यूटर की तेज़ सक्रिय कार्यशील जगह है जहाँ अभी चल रहे प्रोग्राम का डेटा रखा जाता है।',
        },
        keyPoint: {
          en: 'RAM provides fast working memory for active computations.',
          hi: 'रैम सक्रिय कार्यों के लिए तेज़ कार्यशील मेमोरी देती है।',
        },
      },
      {
        id: 'dr_2',
        title: { en: 'Overloaded Single Node vs DeRAM', hi: 'एकल नोड ओवरलोड बनाम डी-रैम' },
        teacherFocus: 'demo',
        narration: {
          en: 'Watch Node 1 on the 3D memory stage spike into the orange overload zone! When all working memory sits on one machine, it bottlenecks. DeRAM solves this by pooling memory across distributed nodes.',
          hi: '3D मेमोरी स्टेज पर पहले नोड को नारंगी ओवरलोड स्तर पर जाते देखिए! जब सारी मेमोरी एक ही मशीन पर हो, तो वह भर जाती है। डी-रैम कई नोड्स की मेमोरी को जोड़कर यह समस्या हल करता है।',
        },
        keyPoint: {
          en: 'DeRAM pools active memory capacity across multiple nodes.',
          hi: 'डी-रैम कई नोड्स की सक्रिय मेमोरी क्षमता को एक साथ जोड़ता है।',
        },
      },
      {
        id: 'dr_3',
        title: { en: 'Balancing Distributed Memory Blocks', hi: 'डिस्ट्रीब्यूटेड मेमोरी ब्लॉक संतुलन' },
        teacherFocus: 'demo',
        narration: {
          en: 'Now watch as DeRAM spreads those 3D memory blocks evenly across all four green memory towers! Every node carries a healthy, balanced share of the active workload.',
          hi: 'अब देखिए कि डी-रैम उन 3D मेमोरी ब्लॉक्स को चारों हरे टावरों में बराबर कैसे बांटता है! हर नोड सुरक्षित और संतुलित क्षमता पर काम करता है।',
        },
        keyPoint: {
          en: 'Balanced allocation prevents single-node memory overload.',
          hi: 'संतुलित आवंटन किसी एक नोड पर ओवरलोड रोकता है।',
        },
      },
      {
        id: 'dr_4',
        title: { en: 'Live Distributed Memory Retrieval', hi: 'लाइव डिस्ट्रीब्यूटेड मेमोरी प्राप्ति' },
        teacherFocus: 'player',
        narration: {
          en: 'And look—when the central terminal sends a memory request, the balanced DeRAM towers stream the required active data right back cleanly and without delay.',
          hi: 'और देखिए—जब केंद्रीय टर्मिनल मेमोरी मांगता है, तो संतुलित डी-रैम टावर तुरंत सक्रिय डेटा वापस भेज देते हैं।',
        },
        keyPoint: {
          en: 'Balanced DeRAM towers serve active memory requests smoothly.',
          hi: 'संतुलित डी-रैम टावर मेमोरी रिक्वेस्ट को सुचारू रूप से पूरा करते हैं।',
        },
      },
    ],
    demoTitle: {
      en: 'DeRAM Virtual Memory Laboratory',
      hi: 'डी-रैम वर्चुअल मेमोरी लैबोरेटरी',
    },
    demoInstruction: {
      en: 'Tap an overloaded green/red memory node tower in 3D, then tap an available node to allocate blocks cleanly (keep all nodes between 40% and 70%), then tap Retrieve!',
      hi: '3D में पहले एक ओवरलोडेड मेमोरी नोड चुनें और फिर खाली नोड पर टैप करके ब्लॉक संतुलित करें (40%–70%), फिर डेटा Retrieve करें!',
    },
    quiz: [
      {
        id: 'dr_q1',
        question: {
          en: 'What does DeRAM stand for?',
          hi: 'डी-रैम (DeRAM) का पूरा नाम क्या है?',
        },
        choices: [
          { en: 'Decentralized RAM (Random Access Memory)', hi: 'डीसेंट्रलाइज़्ड रैम (Decentralized RAM)' },
          { en: 'Direct Radio Antenna Module', hi: 'डायरेक्ट रेडियो एंटीना मॉड्यूल' },
          { en: 'Desktop Reader Archive Mode', hi: 'डेस्कटॉप रीडर आर्काइव मोड' },
          { en: 'Digital Road Asphalt Map', hi: 'डिजिटल रोड एस्फाल्ट मैप' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'DeRAM stands for Decentralized RAM—shared active memory across distributed nodes.',
          hi: 'DeRAM का अर्थ Decentralized RAM है—अनेक नोड्स पर साझा सक्रिय मेमोरी।',
        },
      },
      {
        id: 'dr_q2',
        question: {
          en: 'What is the primary role of RAM in computing?',
          hi: 'कंप्यूटिंग में रैम (RAM) की मुख्य भूमिका क्या है?',
        },
        choices: [
          {
            en: 'Providing fast, active working memory for currently running data and operations',
            hi: 'चल रहे डेटा और कार्यों के लिए तेज़ सक्रिय कार्यशील मेमोरी प्रदान करना',
          },
          { en: 'Generating electric power for buildings', hi: 'इमारतों के लिए बिजली बनाना' },
          { en: 'Printing physical certificates on paper', hi: 'कागज पर प्रमाणपत्र छापना' },
          { en: 'Locking classroom doors automatically', hi: 'क्लासरूम के दरवाज़े लॉक करना' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'RAM stores active working data so programs can access and update it rapidly.',
          hi: 'रैम सक्रिय डेटा को रखता है ताकि प्रोग्राम उसे तुरंत पढ़ और बदल सकें।',
        },
      },
      {
        id: 'dr_q3',
        question: {
          en: 'Why should memory allocations be balanced across distributed nodes?',
          hi: 'मेमोरी आवंटन को कई नोड्स में संतुलित क्यों रखना चाहिए?',
        },
        choices: [
          {
            en: 'To prevent any single node from overloading while leaving memory available elsewhere',
            hi: 'ताकि किसी एक नोड पर अधिक भार न पड़े और अन्य नोड्स की क्षमता का उपयोग हो',
          },
          { en: 'To make half of the nodes stop working', hi: 'ताकि आधे नोड्स बंद हो जाएँ' },
          { en: 'So data can never be retrieved', hi: 'ताकि डेटा वापस न मिल सके' },
          { en: 'To turn green bars into red bars', hi: 'हरे बार को लाल बनाने के लिए' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'Spreading allocations prevents memory exhaustion on hot nodes and keeps access dependable.',
          hi: 'आवंटन बांटने से कोई एक नोड ओवरलोड नहीं होता और मेमोरी एक्सेस सुचारू रहता है।',
        },
      },
      {
        id: 'dr_q4',
        question: {
          en: 'What happens when a memory request arrives in the DeRAM system?',
          hi: 'डी-रैम सिस्टम में मेमोरी रिक्वेस्ट आने पर क्या होता है?',
        },
        choices: [
          {
            en: 'The system locates the node holding that allocated memory block and retrieves the data',
            hi: 'सिस्टम उस मेमोरी ब्लॉक वाले नोड को ढूंढकर डेटा प्राप्त करता है',
          },
          { en: 'All nodes erase their memory immediately', hi: 'सभी नोड्स तुरंत मेमोरी मिटा देते हैं' },
          { en: 'The request is converted into a traffic light', hi: 'रिक्वेस्ट ट्रैफ़िक लाइट में बदल जाती है' },
          { en: 'Memory usage drops to zero permanently', hi: 'मेमोरी उपयोग हमेशा के लिए शून्य हो जाता है' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'Requests resolve directly to the distributed node storing the needed working data.',
          hi: 'रिक्वेस्ट उस डिस्ट्रीब्यूटेड नोड से जुड़ी होती है जहाँ डेटा आवंटित है।',
        },
      },
      {
        id: 'dr_q5',
        question: {
          en: 'Why does memory availability matter for network operations?',
          hi: 'नेटवर्क संचालन के लिए मेमोरी की उपलब्धता क्यों महत्वपूर्ण है?',
        },
        choices: [
          {
            en: 'Applications stall or fail if active memory becomes exhausted or unreachable',
            hi: 'यदि सक्रिय मेमोरी भर जाए या उपलब्ध न हो, तो ऐप्स रुक सकते हैं',
          },
          { en: 'It changes the color of the sky', hi: 'यह आकाश का रंग बदलता है' },
          { en: 'It makes cars drive backward', hi: 'यह गाड़ियों को पीछे चलाता है' },
          { en: 'Memory availability has no effect on software', hi: 'मेमोरी उपलब्धता का कोई असर नहीं होता' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'Healthy, reachable working memory ensures operations can read and process state smoothly.',
          hi: 'पर्याप्त और सुलभ मेमोरी सुनिश्चित करती है कि नेटवर्क कार्य बिना रुके चलें।',
        },
      },
    ],
  },
  {
    id: 'derom',
    chapterNumber: 5,
    heading: 'DeROM',
    fullName: {
      en: 'Decentralized Read-Only Memory',
      hi: 'डीसेंट्रलाइज़्ड रोम (विकेंद्रीकृत रीड-ओनली मेमोरी)',
    },
    accentColor: '#a855f7',
    accentHex: 0xa855f7,
    badgeName: 'DeROM Archive Guardian',
    xpReward: 170,
    summary: {
      en: 'Learn how read-only memory preserves unchangeable reference data across distributed storage nodes and how files are located, read, and verified.',
      hi: 'सीखें कि रीड-ओनली मेमोरी कई स्टोरेज नोड्स पर अपरिवर्तनीय डेटा को कैसे सुरक्षित रखती है और फ़ाइलों को कैसे खोजा व सत्यापित किया जाता है।',
    },
    conceptualNote: {
      en: 'Conceptual 3D Model: Storage pedestals demonstrate read-only file lookup, non-destructive reads, and integrity verification.',
      hi: 'वैचारिक 3D मॉडल: स्टोरेज पेडेस्टल रीड-ओनली फ़ाइल खोज, सुरक्षित पठन और डेटा सत्यापन प्रक्रिया को दर्शाते हैं।',
    },
    segments: [
      {
        id: 'do_1',
        title: { en: 'What Is Read-Only Memory?', hi: 'रीड-ओनली मेमोरी क्या है?' },
        teacherFocus: 'smartboard',
        narration: {
          en: 'Look at the smartboard overview. Read-Only Memory—ROM—stores important records meant to be read reliably without ever being accidentally altered or overwritten.',
          hi: 'स्मार्टबोर्ड पर देखिए। रीड-ओनली मेमोरी यानी ROM ऐसा महत्वपूर्ण डेटा सहेजती है जिसे बिना गलती से बदले सुरक्षित रूप से पढ़ा जा सके।',
        },
        keyPoint: {
          en: 'Read-only access protects stored data from unintended edits.',
          hi: 'रीड-ओनली एक्सेस सहेजे गए डेटा को अनचाहे बदलावों से बचाता है।',
        },
      },
      {
        id: 'do_2',
        title: { en: 'Distributed Archival Lookup', hi: 'डिस्ट्रीब्यूटेड आर्काइव खोज' },
        teacherFocus: 'demo',
        narration: {
          en: 'Watch the purple DeROM vaults illuminate on the 3D stage! Instead of one fragile server, DeROM indexes and distributes read-only archives across multiple independent storage vaults.',
          hi: '3D स्टेज पर बैंगनी डी-रोम वॉल्ट को चमकते देखिए! एक ही सर्वर के बजाय, डी-रोम रीड-ओनली आर्काइव को कई स्वतंत्र स्टोरेज वॉल्ट में सुरक्षित रखता है।',
        },
        keyPoint: {
          en: 'Files reside across multiple distributed storage locations.',
          hi: 'फ़ाइलें कई विकेंद्रीकृत स्टोरेज स्थानों पर सुरक्षित रहती हैं।',
        },
      },
      {
        id: 'do_3',
        title: { en: 'Retrieving Stored Information', hi: 'सहेजी गई जानकारी प्राप्त करना' },
        teacherFocus: 'demo',
        narration: {
          en: 'Now watch those cyan streams pull read-only shards back from every DeROM vault to the central pedestal, while the original archived copies remain completely untouched!',
          hi: 'अब देखिए कैसे सियान किरणें हर डी-रोम वॉल्ट से डेटा के हिस्से वापस लाती हैं, जबकि मूल सहेजी गई प्रतियाँ पूरी तरह सुरक्षित रहती हैं!',
        },
        keyPoint: {
          en: 'Read-only retrieval keeps original archive vaults intact.',
          hi: 'रीड-ओनली प्राप्ति मूल आर्काइव वॉल्ट को पूरी तरह सुरक्षित रखती है।',
        },
      },
      {
        id: 'do_4',
        title: { en: 'Verifying Record Integrity', hi: 'डेटा की सत्यता सत्यापित करना' },
        teacherFocus: 'player',
        narration: {
          en: 'Finally, watch the verification ring scan the retrieved crystal green. That confirms the record matches its original cryptographic fingerprint with zero tampering.',
          hi: 'अंत में, हरे रंग के स्कैनर रिंग को देखिए जो क्रिस्टल को सत्यापित कर रहा है। यह पुष्टि करता है कि रिकॉर्ड बिल्कुल असली और सुरक्षित है।',
        },
        keyPoint: {
          en: 'Lookup + read-only retrieval + verification ensure trustworthy data.',
          hi: 'लोकेट + रीड-ओनली एक्सेस + वेरिफिकेशन विश्वसनीय डेटा सुनिश्चित करते हैं।',
        },
      },
    ],
    demoTitle: {
      en: 'DeROM Decentralized Digital Archive',
      hi: 'डी-रोम विकेंद्रीकृत डिजिटल आर्काइव',
    },
    demoInstruction: {
      en: 'Tap a stored file capsule in 3D (or select below) to Locate its storage node, Retrieve a Read-Only copy (original stays untouched!), and Verify its integrity checksum.',
      hi: '3D में किसी सहेजी फ़ाइल कैप्सूल पर टैप करें—उसका स्टोरेज नोड खोजें, रीड-ओनली कॉपी प्राप्त करें और चेकसम सत्यापित करें।',
    },
    quiz: [
      {
        id: 'do_q1',
        question: {
          en: 'What does DeROM stand for?',
          hi: 'डी-रोम (DeROM) का पूरा नाम क्या है?',
        },
        choices: [
          {
            en: 'Decentralized Read-Only Memory',
            hi: 'डीसेंट्रलाइज़्ड रीड-ओनली मेमोरी (Decentralized Read-Only Memory)',
          },
          { en: 'Dynamic Random Output Monitor', hi: 'डायनामिक रैंडम आउटपुट मॉनिटर' },
          { en: 'Data Router Offline Mode', hi: 'डेटा राउटर ऑफ़लाइन मोड' },
          { en: 'Digital Road Map', hi: 'डिजिटल रोड मैप' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'DeROM stands for Decentralized Read-Only Memory.',
          hi: 'DeROM का पूरा नाम Decentralized Read-Only Memory है।',
        },
      },
      {
        id: 'do_q2',
        question: {
          en: 'What does "read-only" mean when retrieving a stored file?',
          hi: 'सहेजी गई फ़ाइल को "रीड-ओनली" पढ़ने का क्या अर्थ है?',
        },
        choices: [
          {
            en: 'Users can read the file without altering or overwriting the stored original',
            hi: 'उपयोगकर्ता मूल सहेजी गई फ़ाइल को बदले बिना उसे पढ़ सकते हैं',
          },
          { en: 'Nobody is allowed to read the file', hi: 'किसी को भी फ़ाइल पढ़ने की अनुमति नहीं है' },
          { en: 'The file deletes itself after being read once', hi: 'एक बार पढ़ने के बाद फ़ाइल मिट जाती है' },
          { en: 'The file can only be read out loud', hi: 'फ़ाइल को केवल ज़ोर से पढ़ा जा सकता है' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'Read-only access lets applications read trusted records while keeping the stored copy intact.',
          hi: 'रीड-ओनली एक्सेस से मूल डेटा सुरक्षित रहता है और ऐप्स उसे भरोसे के साथ पढ़ सकते हैं।',
        },
      },
      {
        id: 'do_q3',
        question: {
          en: 'Why are files distributed across multiple storage nodes in DeROM?',
          hi: 'डी-रोम में फ़ाइलें कई स्टोरेज नोड्स पर क्यों रखी जाती हैं?',
        },
        choices: [
          {
            en: 'So data remains retrievable even if a single storage node goes offline',
            hi: 'ताकि एक स्टोरेज नोड बंद होने पर भी डेटा उपलब्ध रहे',
          },
          { en: 'So files become harder for anyone to verify', hi: 'ताकि फ़ाइलों को सत्यापित करना मुश्किल हो' },
          { en: 'To waste disk capacity on purpose', hi: 'जानबूझकर डिस्क स्थान बर्बाद करने के लिए' },
          { en: 'Because files cannot fit on digital storage', hi: 'क्योंकि फ़ाइलें डिजिटल स्टोरेज में नहीं आतीं' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'Distributed storage avoids a single point of failure for important archival records.',
          hi: 'डिस्ट्रीब्यूटेड स्टोरेज किसी एक स्थान पर विफलता के जोखिम को खत्म करता है।',
        },
      },
      {
        id: 'do_q4',
        question: {
          en: 'What is the final verification step after retrieving a file from DeROM?',
          hi: 'डी-रोम से फ़ाइल प्राप्त करने के बाद अंतिम सत्यापन चरण क्या करता है?',
        },
        choices: [
          {
            en: 'Confirms the retrieved data matches its expected integrity signature without tampering',
            hi: 'पुष्टि करता है कि प्राप्त डेटा मूल के समान है और उसमें छेड़छाड़ नहीं हुई है',
          },
          { en: 'Changes the file name randomly', hi: 'फ़ाइल का नाम बेतरतीब बदल देता है' },
          { en: 'Turns the node into active RAM', hi: 'नोड को सक्रिय रैम में बदल देता है' },
          { en: 'Deletes the verification record', hi: 'वेरिफिकेशन रिकॉर्ड मिटा देता है' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'Verification ensures the caller received the authentic, intact stored information.',
          hi: 'सत्यापन सुनिश्चित करता है कि प्राप्त जानकारी असली और सुरक्षित है।',
        },
      },
      {
        id: 'do_q5',
        question: {
          en: 'Why does reliable read-only data retrieval matter for decentralized applications?',
          hi: 'विकेंद्रीकृत ऐप्स के लिए भरोसेमंद रीड-ओनली डेटा प्राप्ति क्यों महत्वपूर्ण है?',
        },
        choices: [
          {
            en: 'Apps depend on consistent, unmodified reference records across every participant',
            hi: 'ऐप्स सभी प्रतिभागियों के लिए एकसमान और अपरिवर्तित संदर्भ डेटा पर निर्भर करते हैं',
          },
          { en: 'It makes screens brighter at night', hi: 'यह रात में स्क्रीन को चमकीला बनाता है' },
          { en: 'It replaces peer connections completely', hi: 'यह पीयर कनेक्शन को पूरी तरह बदल देता है' },
          { en: 'It prevents packets from moving', hi: 'यह पैकेट्स को चलने से रोकता है' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'Consistent reference data lets all nodes trust shared state and historical records.',
          hi: 'स्थिर संदर्भ डेटा सभी नोड्स को साझा रिकॉर्ड पर भरोसा करने की क्षमता देता है।',
        },
      },
    ],
  },
  {
    id: 'memory_layer',
    chapterNumber: 6,
    heading: 'Memory Layer',
    accentColor: '#84cc16',
    accentHex: 0x84cc16,
    badgeName: 'Memory Layer Master',
    xpReward: 200,
    summary: {
      en: 'Bring everything together by seeing how interconnected memory nodes form a cohesive network memory fabric supporting distributed operations.',
      hi: 'देखें कि कैसे आपस में जुड़े मेमोरी नोड्स एक संपूर्ण नेटवर्क मेमोरी फैब्रिक बनाते हैं जो सभी डिस्ट्रीब्यूटेड कार्यों को सहारा देता है।',
    },
    conceptualNote: {
      en: 'Conceptual 3D Model: Six interconnected memory nodes illustrate fabric connectivity, cross-node routing, and live memory requests.',
      hi: 'वैचारिक 3D मॉडल: छह जुड़े हुए मेमोरी नोड्स फैब्रिक कनेक्टिविटी, क्रॉस-नोड राउटिंग और लाइव मेमोरी रिक्वेस्ट को दर्शाते हैं।',
    },
    segments: [
      {
        id: 'ml_1',
        title: { en: 'What Is Network Memory Infrastructure?', hi: 'नेटवर्क मेमोरी इंफ्रास्ट्रक्चर क्या है?' },
        teacherFocus: 'player',
        narration: {
          en: 'Now we tie everything together! Instead of treating networking and memory separately, the Memory Layer unifies coded transport, peer routing, active DeRAM, and archival DeROM into one fabric.',
          hi: 'अब हम सबको जोड़ते हैं! नेटवर्किंग और मेमोरी को अलग मानने के बजाय, मेमोरी लेयर कोडिंग, पीयर राउटिंग, सक्रिय डी-रैम और डी-रोम को एक साथ जोड़ती है।',
        },
        keyPoint: {
          en: 'The Memory Layer unifies network transport and distributed memory.',
          hi: 'मेमोरी लेयर नेटवर्क ट्रांसपोर्ट और डिस्ट्रीब्यूटेड मेमोरी को एकजुट करती है।',
        },
      },
      {
        id: 'ml_2',
        title: { en: 'Connecting Memory Nodes', hi: 'मेमोरी नोड्स को जोड़ना' },
        teacherFocus: 'demo',
        narration: {
          en: 'Look at the 3D hexagon ring beside me—the first three memory nodes are coming online and establishing fiber bridges to share active state across neighbors.',
          hi: 'मेरे पास 3D षट्भुज रिंग को देखिए—पहले तीन मेमोरी नोड्स ऑनलाइन आ रहे हैं और पड़ोसी नोड्स के साथ लिंक बना रहे हैं।',
        },
        keyPoint: {
          en: 'Connected memory nodes share requests and synchronize state.',
          hi: 'जुड़े हुए मेमोरी नोड्स रिक्वेस्ट साझा करते हैं और स्थिति सिंक रखते हैं।',
        },
      },
      {
        id: 'ml_3',
        title: { en: 'Live Data Flow Across the Fabric', hi: 'फैब्रिक में लाइव डेटा प्रवाह' },
        teacherFocus: 'demo',
        narration: {
          en: 'Watch as all six memory nodes light up in bright lime green! Incoming memory requests now travel cleanly across interconnected nodes and resolve seamlessly.',
          hi: 'देखिए सभी छह मेमोरी नोड्स चमकीले हरे रंग में सक्रिय हो गए हैं! अब मेमोरी रिक्वेस्ट जुड़े हुए नोड्स से होकर बिना रुकावट पूरी होती हैं।',
        },
        keyPoint: {
          en: 'Requests travel cleanly across linked memory resources.',
          hi: 'रिक्वेस्ट जुड़े हुए मेमोरी संसाधनों के बीच सुगमता से चलती हैं।',
        },
      },
      {
        id: 'ml_4',
        title: { en: 'Complete Optimum Memory Layer', hi: 'संपूर्ण ऑप्टिमम मेमोरी लेयर' },
        teacherFocus: 'smartboard',
        narration: {
          en: 'Every node and bridge in our classroom model is synchronized! You have seen all six Optimum technologies in action—feel free to interact with the 3D stage or test your knowledge anytime.',
          hi: 'हमारा पूरा मेमोरी मॉडल सिंक हो चुका है! आपने ऑप्टिमम की सभी छह तकनीकों को लाइव देखा—आप चाहें तो 3D स्टेज पर टैप कर सकते हैं या क्विज़ दे सकते हैं।',
        },
        keyPoint: {
          en: 'All 6 memory nodes linked in the unified Optimum infrastructure.',
          hi: 'एकीकृत ऑप्टिमम इंफ्रास्ट्रक्चर में सभी 6 मेमोरी नोड्स सक्रिय हैं।',
        },
      },
    ],
    demoTitle: {
      en: 'Memory Layer Connected Infrastructure',
      hi: 'मेमोरी लेयर कनेक्टेड इंफ्रास्ट्रक्चर',
    },
    demoInstruction: {
      en: 'Tap each of the 6 3D Memory Nodes in the network fabric to bring them online, illuminate the fiber links, and dispatch live cross-node memory requests!',
      hi: 'नेटवर्क फैब्रिक में सभी 6 3D मेमोरी नोड्स पर टैप करें ताकि वे ऑनलाइन आ जाएँ, सभी लिंक चमक उठें और लाइव मेमोरी रिक्वेस्ट चलने लगें!',
    },
    quiz: [
      {
        id: 'ml_q1',
        question: {
          en: 'What is the role of the Memory Layer in Optimum?',
          hi: 'ऑप्टिमम में मेमोरी लेयर (Memory Layer) की क्या भूमिका है?',
        },
        choices: [
          {
            en: 'Connecting distributed memory components and transport into one unified infrastructure',
            hi: 'डिस्ट्रीब्यूटेड मेमोरी घटकों और डेटा ट्रांसपोर्ट को एक एकीकृत इंफ्रास्ट्रक्चर में जोड़ना',
          },
          { en: 'Displaying advertisements on skyscrapers only', hi: 'केवल इमारतों पर विज्ञापन दिखाना' },
          { en: 'Turning off all vehicles on the street', hi: 'सड़क के सभी वाहनों को बंद करना' },
          { en: 'Deleting stored DeROM files', hi: 'सहेजी गई डी-रोम फ़ाइलें मिटाना' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'The Memory Layer ties together nodes, routing, active RAM, and read-only storage to support network operations.',
          hi: 'मेमोरी लेयर नोड्स, राउटिंग, सक्रिय रैम और रीड-ओनली स्टोरेज को जोड़कर नेटवर्क संचालन को सहारा देती है।',
        },
      },
      {
        id: 'ml_q2',
        question: {
          en: 'What are "memory nodes" in the Memory Layer?',
          hi: 'मेमोरी लेयर में "मेमोरी नोड्स" क्या हैं?',
        },
        choices: [
          {
            en: 'Connected network participants that store, manage, and serve memory resources',
            hi: 'जुड़े हुए नेटवर्क घटक जो मेमोरी संसाधनों को सहेजते, प्रबंधित करते और उपलब्ध कराते हैं',
          },
          { en: 'Physical traffic cones on a road', hi: 'सड़क पर रखे ट्रैफ़िक कोन' },
          { en: 'Standalone offline calculators', hi: 'बिना नेटवर्क के ऑफ़लाइन कैलकुलेटर' },
          { en: 'Decorative ceiling lights', hi: 'छत की सजावटी लाइटें' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'Memory nodes form the connected building blocks of the distributed memory fabric.',
          hi: 'मेमोरी नोड्स डिस्ट्रीब्यूटेड मेमोरी फैब्रिक की जुड़ी हुई इकाइयाँ हैं।',
        },
      },
      {
        id: 'ml_q3',
        question: {
          en: 'What happened in the 3D demo when all 6 memory nodes were activated?',
          hi: '3D डेमो में सभी 6 मेमोरी नोड्स को सक्रिय करने पर क्या हुआ?',
        },
        choices: [
          {
            en: 'Fiber links connected across nodes and memory requests flowed through the complete fabric',
            hi: 'नोड्स के बीच फाइबर लिंक जुड़ गए और पूरे फैब्रिक में मेमोरी रिक्वेस्ट चलने लगीं',
          },
          { en: 'The network split into disconnected pieces', hi: 'नेटवर्क अलग-अलग टुकड़ों में टूट गया' },
          { en: 'All lights switched off', hi: 'सभी लाइटें बंद हो गईं' },
          { en: 'Nothing changed between nodes', hi: 'नोड्स के बीच कुछ नहीं बदला' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'Activating nodes completes the shared topology so requests move smoothly across components.',
          hi: 'नोड्स के सक्रिय होने से साझा टोपोलॉजी पूरी होती है और डेटा प्रवाह सुचारू हो जाता है।',
        },
      },
      {
        id: 'ml_q4',
        question: {
          en: 'How does the Memory Layer handle an incoming memory request?',
          hi: 'मेमोरी लेयर किसी आने वाली मेमोरी रिक्वेस्ट को कैसे संभालती है?',
        },
        choices: [
          {
            en: 'Routes the request through connected nodes to the right active or read-only resource',
            hi: 'जुड़े नोड्स के ज़रिए रिक्वेस्ट को सही सक्रिय या रीड-ओनली संसाधन तक पहुंचाती है',
          },
          { en: 'Broadcasts audio music to speakers', hi: 'स्पीकर पर संगीत बजाती है' },
          { en: 'Discards every request without reading it', hi: 'बिना पढ़े हर रिक्वेस्ट रद्द कर देती है' },
          { en: 'Waits for a manual paper form', hi: 'कागज के फॉर्म का इंतज़ार करती है' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'Connected memory resources cooperate so applications receive the right data without needing to manage raw hardware.',
          hi: 'जुड़े मेमोरी संसाधन मिलकर ऐप को सही डेटा पहुंचाते हैं।',
        },
      },
      {
        id: 'ml_q5',
        question: {
          en: 'Which group of technologies works together inside Optimum’s ecosystem?',
          hi: 'ऑप्टिमम इकोसिस्टम के भीतर कौन सी तकनीकें एक साथ काम करती हैं?',
        },
        choices: [
          {
            en: 'RLNC, mump2p, DeRAM, DeROM, and the Memory Layer',
            hi: 'RLNC, mump2p, DeRAM, DeROM और Memory Layer',
          },
          { en: 'Only USB cables and keyboards', hi: 'केवल यूएसबी केबल और कीबोर्ड' },
          { en: 'Only analog AM radio towers', hi: 'केवल एनालॉग रेडियो टावर' },
          { en: 'Only standalone spreadsheets', hi: 'केवल ऑफ़लाइन स्प्रेडशीट' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'Together, RLNC, mump2p, DeRAM, DeROM, and the Memory Layer form Optimum’s full network memory system.',
          hi: 'RLNC, mump2p, DeRAM, DeROM और Memory Layer मिलकर ऑप्टिमम का संपूर्ण नेटवर्क मेमोरी सिस्टम बनाते हैं।',
        },
      },
    ],
  },
];
