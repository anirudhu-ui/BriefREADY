// Fixed wording of the brief in the developer's language. Client quotes are never translated here.
import type { BriefLang } from "./engine/language";

export interface BriefStrings {
  draft: string;
  tbc: string;
  clientSaid: string;
  clientWords: string;
  confirm: (label: string) => string;
  readiness: (a: number, b: number) => string;
  confirmed: string;
  toConfirm: string;
  questions: string;
  nothingConfirmed: string;
  nothingLeft: string;
  noMention: string;
  nothingToAsk: string;
  questionsForYou: string;
}

export const STRINGS: Record<BriefLang, BriefStrings> = {
  en: {
    draft: "Draft brief", tbc: "To be confirmed", clientSaid: "client said", clientWords: "client’s words",
    confirm: (l) => `Confirm ${l.toLowerCase()}`, readiness: (a, b) => `Readiness: ${a} of ${b} decisions confirmed.`,
    confirmed: "Confirmed", toConfirm: "To be confirmed", questions: "Questions for the client", nothingConfirmed: "Nothing confirmed yet.",
    nothingLeft: "Nothing left.", noMention: "no mention in the request", nothingToAsk: "Nothing left to ask.", questionsForYou: "Questions for you",
  },
  hi: {
    draft: "ब्रीफ़ का मसौदा", tbc: "पुष्टि बाकी", clientSaid: "क्लाइंट ने कहा", clientWords: "क्लाइंट के शब्द",
    confirm: (l) => `पुष्टि करें: ${l}`, readiness: (a, b) => `तैयारी: ${b} में से ${a} निर्णय पक्के।`,
    confirmed: "पक्का", toConfirm: "पुष्टि बाकी", questions: "क्लाइंट से सवाल", nothingConfirmed: "अभी कुछ पक्का नहीं।",
    nothingLeft: "कुछ बाकी नहीं।", noMention: "अनुरोध में ज़िक्र नहीं", nothingToAsk: "पूछने को कुछ बाकी नहीं।", questionsForYou: "आपके लिए सवाल",
  },
  te: {
    draft: "బ్రీఫ్ ముసాయిదా", tbc: "నిర్ధారించాలి", clientSaid: "క్లయింట్ చెప్పింది", clientWords: "క్లయింట్ మాటలు",
    confirm: (l) => `నిర్ధారించండి: ${l}`, readiness: (a, b) => `సిద్ధత: ${b} నిర్ణయాల్లో ${a} ఖరారు.`,
    confirmed: "ఖరారైనవి", toConfirm: "నిర్ధారించాల్సినవి", questions: "క్లయింట్‌కు ప్రశ్నలు", nothingConfirmed: "ఇంకా ఏదీ ఖరారు కాలేదు.",
    nothingLeft: "ఏమీ మిగలలేదు.", noMention: "అభ్యర్థనలో ప్రస్తావన లేదు", nothingToAsk: "అడగాల్సింది ఏమీ లేదు.", questionsForYou: "మీ కోసం ప్రశ్నలు",
  },
};

// [Hindi, Telugu] for every checklist label and project type in data/packs
export const TERMS: Record<string, [string, string]> = {
  Access: ["एक्सेस", "యాక్సెస్"], Audience: ["लक्षित दर्शक", "లక్ష్య ప్రేక్షకులు"], Budget: ["बजट", "బడ్జెట్"],
  "Changes after launch": ["लॉन्च के बाद बदलाव", "లాంచ్ తర్వాత మార్పులు"], Client: ["क्लाइंट", "క్లయింట్"], "Client provides": ["क्लाइंट क्या देगा", "క్లయింట్ ఇచ్చేవి"],
  Colours: ["रंग", "రంగులు"], Deadline: ["समय-सीमा", "గడువు"], "Definition of done": ["काम पूरा होने की शर्त", "పని పూర్తయినట్టు ప్రమాణం"],
  Deliverable: ["क्या बनाना है", "అందించాల్సింది"], "Domain and hosting": ["डोमेन और होस्टिंग", "డొమైన్ మరియు హోస్టింగ్"],
  "Errors and odd cases": ["गलतियाँ और असामान्य मामले", "లోపాలు, అసాధారణ సందర్భాలు"], Features: ["फ़ीचर", "ఫీచర్లు"],
  "Files and formats": ["फ़ाइलें और फ़ॉर्मेट", "ఫైళ్లు మరియు ఫార్మాట్లు"], "Final approver": ["अंतिम मंज़ूरी देने वाला", "తుది ఆమోదం ఇచ్చేవారు"],
  "Footage and assets": ["फ़ुटेज और सामग्री", "ఫుటేజ్ మరియు సామగ్రి"], Goal: ["लक्ष्य", "లక్ష్యం"], "How many pieces": ["कितने पीस", "ఎన్ని పీస్‌లు"],
  "How often": ["कितनी बार", "ఎంత తరచుగా"], "Input data": ["इनपुट डेटा", "ఇన్‌పుట్ డేటా"], Keywords: ["कीवर्ड", "కీవర్డ్‌లు"], Languages: ["भाषाएँ", "భాషలు"],
  Length: ["लंबाई", "నిడివి"], "Number of concepts": ["कॉन्सेप्ट की संख्या", "కాన్సెప్ట్‌ల సంఖ్య"], "Other systems": ["दूसरे सिस्टम", "ఇతర సిస్టమ్‌లు"],
  Output: ["आउटपुट", "అవుట్‌పుట్"], Pages: ["पेज", "పేజీలు"], "Platform and format": ["प्लेटफ़ॉर्म और फ़ॉर्मेट", "ప్లాట్‌ఫారమ్ మరియు ఫార్మాట్"],
  Platforms: ["प्लेटफ़ॉर्म", "ప్లాట్‌ఫారమ్‌లు"], "Reference examples": ["रेफ़रेंस उदाहरण", "రిఫరెన్స్ ఉదాహరణలు"], "Revision rounds": ["संशोधन के दौर", "సవరణ రౌండ్లు"],
  Rights: ["अधिकार", "హక్కులు"], Script: ["स्क्रिप्ट", "స్క్రిప్ట్"], "Sign-in": ["साइन-इन", "సైన్-ఇన్"], "Sources and facts": ["स्रोत और तथ्य", "మూలాలు మరియు వాస్తవాలు"],
  "Store publishing": ["स्टोर पर प्रकाशन", "స్టోర్‌లో ప్రచురణ"], "Support after delivery": ["डिलीवरी के बाद सहायता", "డెలివరీ తర్వాత సహాయం"],
  "Tone of voice": ["लेखन का लहजा", "రచనా శైలి"], "Tools involved": ["इस्तेमाल होने वाले टूल", "వాడే టూల్స్"], Topics: ["विषय", "అంశాలు"],
  "Visual style": ["दिखावट की शैली", "విజువల్ శైలి"], Volume: ["मात्रा", "పరిమాణం"], "What is included": ["क्या शामिल है", "ఏమి ఉంటాయి"],
  "Where it will be used": ["कहाँ इस्तेमाल होगा", "ఎక్కడ వాడతారు"], "Who uses it": ["कौन इस्तेमाल करेगा", "ఎవరు వాడతారు"],
  App: ["ऐप", "యాప్"], "Automation / data": ["ऑटोमेशन / डेटा", "ఆటోమేషన్ / డేటా"], "Logo / branding": ["लोगो / ब्रांडिंग", "లోగో / బ్రాండింగ్"],
  "Content / writing": ["कंटेंट / लेखन", "కంటెంట్ / రచన"], "General project": ["सामान्य प्रोजेक्ट", "సాధారణ ప్రాజెక్ట్"],
  "Video / graphics": ["वीडियो / ग्राफ़िक्स", "వీడియో / గ్రాఫిక్స్"], Website: ["वेबसाइट", "వెబ్‌సైట్"],
};

export const term = (s: string, lang: BriefLang): string => (lang === "en" ? s : (TERMS[s]?.[lang === "hi" ? 0 : 1] ?? s));
