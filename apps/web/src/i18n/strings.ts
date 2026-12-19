/**
 * Structured string layer (English / Hindi / Telugu).
 */
export type Locale = 'en' | 'hi' | 'te';

export const LOCALE_LABELS: Record<Locale, string> = {
  en: 'English',
  hi: 'हिन्दी (Hindi)',
  te: 'తెలుగు (Telugu)',
};

export const STRINGS = {
  en: {
    brand: 'FOG MODE',
    tagline: 'Train connection guardian',
    splashHeadline: 'Never miss a connection in the fog.',
    simulatedLabel: 'SIMULATED',
    whatShouldIDo: 'What should I do?',
    waitTrainA: 'Wait for Train A',
    rebookNow: 'Rebook now',
    notifySomeone: 'Notify someone',
    shareStatus: 'Share my status',
    nav: { live: 'Live', plan: 'Plan', book: 'Book', alerts: 'Alerts', more: 'More' },
    statusLabel: {
      SAFE: 'SAFE',
      AT_RISK: 'AT RISK',
      CRITICAL: 'CRITICAL',
      INSUFFICIENT_DATA: 'INSUFFICIENT DATA',
    },
    statusHeadline: {
      SAFE: 'Path is clear',
      AT_RISK: 'Connection tightening',
      CRITICAL: 'Likely to miss Train B',
      INSUFFICIENT_DATA: "Can't see the train",
    },
  },
  hi: {
    brand: 'FOG MODE',
    tagline: 'ट्रेन कनेक्शन रक्षक',
    splashHeadline: 'कोहरे में अपनी कनेक्टिंग ट्रेन कभी न चूकें।',
    simulatedLabel: 'सिम्युलेटेड',
    whatShouldIDo: 'अब मुझे क्या करना चाहिए?',
    waitTrainA: 'ट्रेन A का इंतज़ार करें',
    rebookNow: 'अभी रीबुक करें',
    notifySomeone: 'किसी को सूचित करें',
    shareStatus: 'स्टेटस साझा करें',
    nav: { live: 'लाइव', plan: 'प्लान', book: 'बुक', alerts: 'अलर्ट', more: 'और' },
    statusLabel: {
      SAFE: 'सुरक्षित',
      AT_RISK: 'जोखिम में',
      CRITICAL: 'गंभीर',
      INSUFFICIENT_DATA: 'डेटा अपर्याप्त',
    },
    statusHeadline: {
      SAFE: 'रास्ता साफ़ है',
      AT_RISK: 'समय कम हो रहा है',
      CRITICAL: 'ट्रेन B छूट सकती है',
      INSUFFICIENT_DATA: 'ट्रेन नहीं दिख रही',
    },
  },
  te: {
    brand: 'FOG MODE',
    tagline: 'రైలు కనెక్షన్ రక్షకుడు',
    splashHeadline: 'మంచులో మీ కనెక్టింగ్ రైలును ఎప్పుడూ మిస్ అవ్వకండి.',
    simulatedLabel: 'సిమ్యులేటెడ్',
    whatShouldIDo: 'నేను ఏమి చేయాలి?',
    waitTrainA: 'రైలు A కోసం వేచి ఉండండి',
    rebookNow: 'ఇప్పుడే రీబుక్ చేయండి',
    notifySomeone: 'ఒకరికి తెలియజేయండి',
    shareStatus: 'స్థితిని పంచుకోండి',
    nav: { live: 'లైవ్', plan: 'ప్లాన్', book: 'బుక్', alerts: 'అలర్ట్‌లు', more: 'మరిన్ని' },
    statusLabel: {
      SAFE: 'సురక్షితం',
      AT_RISK: 'ప్రమాదంలో',
      CRITICAL: 'క్రిటికల్',
      INSUFFICIENT_DATA: 'డేటా లేదు',
    },
    statusHeadline: {
      SAFE: 'మార్గం స్పష్టంగా ఉంది',
      AT_RISK: 'సమయం తగ్గుతోంది',
      CRITICAL: 'రైలు B మిస్ కావచ్చు',
      INSUFFICIENT_DATA: 'రైలు కనిపించడం లేదు',
    },
  },
} as const;

export function t(locale: Locale = 'en') {
  return STRINGS[locale] ?? STRINGS.en;
}
