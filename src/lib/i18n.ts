'use client';

import { useCallback, useEffect, useState } from 'react';

export type AppLang = 'en' | 'hi';

const LANG_STORAGE_KEY = 'pin2meet_lang';
const LANG_EVENT_NAME = 'pin2meet:lang-change';

export function useAppLang(): [AppLang, (next: AppLang) => void] {
  const [lang, setLangState] = useState<AppLang>('en');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'hi') {
        setLangState(saved);
      }
    } catch {
      // ignore storage errors
    }

    const handleLangEvent = (event: Event) => {
      const detail = (event as CustomEvent<AppLang>).detail;
      if (detail === 'en' || detail === 'hi') {
        setLangState(detail);
      }
    };

    window.addEventListener(LANG_EVENT_NAME, handleLangEvent);
    return () => window.removeEventListener(LANG_EVENT_NAME, handleLangEvent);
  }, []);

  const setLang = useCallback((next: AppLang) => {
    setLangState(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new CustomEvent<AppLang>(LANG_EVENT_NAME, { detail: next }));
  }, []);

  return [lang, setLang];
}

export interface FeatureHighlightCopy {
  title: string;
  description: string;
}

export interface HowItWorksStep {
  step: string;
  title: string;
  summary: string;
  points: string[];
}

export interface UseCaseCopy {
  title: string;
  description: string;
}

export interface FaqCopy {
  question: string;
  answer: string[];
}

export const HOME_TEXT: Record<
  AppLang,
  {
    createBtn: string;
    heroStart: string;
    heroAccent: string;
    heroIntroBeforeUrl: string;
    heroIntroAfterUrl: string;
    tabJoin: string;
    tabCreate: string;
    joinTitle: string;
    joinSubtitle: string;
    nextBtn: string;
    features: FeatureHighlightCopy[];
    howTitle: string;
    howSubtitle: string;
    howSteps: HowItWorksStep[];
    useCasesTitle: string;
    useCasesSubtitle: string;
    useCases: UseCaseCopy[];
    faqTitle: string;
    faqs: FaqCopy[];
  }
> = {
  en: {
    createBtn: 'Create',
    heroStart: 'Lost in a crowd or without your phone?',
    heroAccent: 'Find your people in seconds.',
    heroIntroBeforeUrl:
      'No signup needed. Save up to 500 group phone numbers with a 4-digit PIN—then open',
    heroIntroAfterUrl: 'from any phone to call or chat live.',
    tabJoin: 'Open My Chat',
    tabCreate: 'Create Group',
    joinTitle: 'Open Private Chat',
    joinSubtitle: 'Enter your 10-digit phone number and 4-digit PIN.',
    nextBtn: 'Next',
    features: [
      {
        title: 'See Every Number & One-Tap Call',
        description:
          'Every group member can view all saved names, phone numbers, and call directly.',
      },
      {
        title: 'Instant Chat & Live Online Count',
        description:
          'See how many group members are logged in and active right now with instant messaging.',
      },
      {
        title: 'End-to-End Encrypted Chat',
        description:
          'Your chat is end-to-end encrypted—no one can read your messages except your group.',
      },
      {
        title: 'Creator-Controlled Cleanup',
        description:
          'Once everyone meets up safely, only the creator can log in with their phone and delete the chat.',
      },
    ],
    howTitle: 'How Pin2Meet Works',
    howSubtitle:
      'Simple 3-step emergency reconnection for families, friends, and event groups—no account required.',
    howSteps: [
      {
        step: '1',
        title: 'Save Your Group Online First',
        summary:
          'Before heading to a mela, trip, wedding, or phone-free venue, create a quick group record in seconds.',
        points: [
          'Enter your Creator Name, 10-digit phone number, and an optional group title or meetup spot.',
          'Add up to 500 family members, friends, or teammates with their 10-digit numbers.',
          'Set one shared 4-digit PIN for everyone—or tick the option to give each person a separate 4-digit PIN.',
        ],
      },
      {
        step: '2',
        title: 'Open Chat From Any Phone',
        summary:
          'If you get separated in a crowd, your battery dies, or phones are kept outside in a locker, borrow any phone.',
        points: [
          'Open pin2meet.xpertbite.in (or the Pin2Meet app) on any device—no OTP, email, or login needed.',
          'Enter any registered 10-digit phone number from the list along with the 4-digit PIN.',
          'Your private, end-to-end encrypted group chat room opens automatically with every member inside.',
        ],
      },
      {
        step: '3',
        title: 'Call, Chat, View PINs & Clean Up',
        summary:
          'Coordinate smoothly in real time and keep full creator control until everyone gets home safely.',
        points: [
          'Open the Contacts list (with S.No.) to see everyone, check who is online, and call in one tap.',
          'Send instant text messages (up to 500 words), quick status replies, and photos in group chat.',
          'Only the creator can view all assigned PINs, download the full chat (.txt), or delete the group (restorable for 30 days).',
        ],
      },
    ],
    useCasesTitle: 'Built for Every Trip, Mela, Function & Crowd',
    useCasesSubtitle:
      'Create an instant no-login group directory and private chat for any gathering.',
    useCases: [
      {
        title: 'Trips, Tours & Yatra Tracker',
        description:
          'Keep your trip, college tour, trek, or family yatra group connected even if someone’s phone battery dies or signal drops temporarily.',
      },
      {
        title: 'Crowd Finder & Kumbh Mela',
        description:
          'Ideal for massive crowds, fairs, concerts, and railway stations. If anyone gets separated, they can reconnect from any bystander’s phone in seconds.',
      },
      {
        title: 'Weddings & All Functions',
        description:
          'Organize family guests, coordinators, and drivers for weddings, sangeet, or events in one temporary 4-digit PIN chat without forcing anyone to sign up.',
      },
      {
        title: 'No-Phone Zones & Lockers',
        description:
          'At temples, exam centers, or secure venues where phones must stay in a locker, step outside, borrow any phone, enter Phone + PIN, and reach your group.',
      },
    ],
    faqTitle: 'Frequently Asked Questions',
    faqs: [
      {
        question: 'Is my group chat end-to-end encrypted and private?',
        answer: [
          'Yes. Your chat is end-to-end encrypted and protected for privacy—no one outside your group can read your messages except you and your added group members.',
          'Only people whose 10-digit phone numbers were added and who enter the matching 4-digit PIN can open the room. Pin2Meet never requires a public account, never tracks background GPS, and never reads your device address book.',
        ],
      },
      {
        question: 'How does Pin2Meet work without signup or login?',
        answer: [
          'Pin2Meet does not ask anyone for an email, password, or OTP verification. When the group creator sets up a group, they simply type the group member names and 10-digit phone numbers (from 1 up to 500 people) and pick a 4-digit numeric PIN.',
          'After that, any person whose number was added to that list can visit pin2meet.xpertbite.in or open the Pin2Meet Android app, type their own phone number and the 4-digit PIN, and go straight into the private group chat.',
        ],
      },
      {
        question: 'What if I lose my group in a crowd or my phone is in a locker / battery is dead?',
        answer: [
          'Borrow any friend’s, relative’s, or volunteer’s smartphone and open pin2meet.xpertbite.in in Chrome or any browser.',
          'Type your own 10-digit registered mobile number and the 4-digit group PIN. Your group directory opens immediately—you can see every saved member’s phone number, tap Call to dial them using that phone, or send a live message saying where you are waiting.',
        ],
      },
      {
        question: 'Can everyone use one 4-digit PIN, or can each member have a different PIN?',
        answer: [
          'Both options are supported. By default, you set one shared 4-digit PIN so your whole family or team remembers a single easy code.',
          'If you prefer separate security per member, simply tick the "Set different 4-digit PIN for each person" checkbox while creating the group. You can then assign a unique 4-digit PIN to the Creator and every individual member, and each member can only unlock the chat with their own PIN.',
        ],
      },
      {
        question: 'What can members see and send inside the private chat?',
        answer: [
          'Inside the chat room, everyone can see the sequential Group ID (such as #001), live count of how many members are currently online, date headers (Today, Yesterday, etc.), and the full People list with Serial Numbers (S.No. 1, 2, 3...) and Call buttons.',
          'Members can tap quick phrases (like "Where are you? 📍" or "I am safe here ✅"), write detailed messages up to 500 words, or attach photos cleanly.',
        ],
      },
      {
        question: 'What happens when the Creator deletes or restores a chat?',
        answer: [
          'Only the Group Creator can view all assigned PINs, export the chat (.txt), or delete the group chat when an event finishes. Once deleted, all active members are disconnected immediately.',
          'Within 30 days, the Creator can log back in using their creator phone number and PIN to restore the group record, while team members who try to log in see the Creator’s name and phone number so they can reach out. Self-restore expires after 30 days.',
        ],
      },
    ],
  },
  hi: {
    createBtn: 'बनाएं',
    heroStart: 'भीड़ में बिछड़ गए या पास में फ़ोन नहीं है?',
    heroAccent: 'सेकंडों में अपने लोगों से जुड़ें।',
    heroIntroBeforeUrl:
      'बिना किसी साइनअप के। बस 4-अंक के PIN के साथ 500 लोगों के नंबर सेव करें—फिर किसी भी फ़ोन पर',
    heroIntroAfterUrl: 'खोलकर तुरंत कॉल या लाइव चैट करें।',
    tabJoin: 'चैट खोलें',
    tabCreate: 'ग्रुप बनाएं',
    joinTitle: 'प्राइवेट चैट खोलें',
    joinSubtitle: 'अपना 10-अंकों का फ़ोन नंबर और 4-अंक का PIN डालें।',
    nextBtn: 'अगला',
    features: [
      {
        title: 'सभी नंबर देखें और एक-टैप कॉल करें',
        description:
          'ग्रुप का हर सदस्य सभी सेव नाम और फ़ोन नंबर देख सकता है और सीधे कॉल कर सकता है।',
      },
      {
        title: 'तुरंत चैट और लाइव ऑनलाइन संख्या',
        description:
          'देखें कि अभी ग्रुप में कितने लोग लॉग इन हैं और बिना किसी देरी के तुरंत चैट करें।',
      },
      {
        title: 'एंड-टू-एंड एन्क्रिप्टेड चैट',
        description:
          'आपकी चैट एंड-टू-एंड एन्क्रिप्टेड है—आपके ग्रुप के अलावा कोई इसे नहीं पढ़ सकता।',
      },
      {
        title: 'क्रिएटर के नियंत्रण में डिलीट सुविधा',
        description:
          'सभी के सुरक्षित मिलने के बाद केवल ग्रुप क्रिएटर ही लॉग इन करके चैट को डिलीट कर सकता है।',
      },
    ],
    howTitle: 'Pin2Meet कैसे काम करता है',
    howSubtitle:
      'परिवार, दोस्तों और यात्रा/इवेंट ग्रुप के लिए आसान 3-स्टेप कनेक्शन—बिना किसी अकाउंट बनाए।',
    howSteps: [
      {
        step: '1',
        title: 'पहले अपना ग्रुप ऑनलाइन सेव करें',
        summary:
          'मेला, यात्रा, शादी या नो-फ़ोन ज़ोन में जाने से पहले कुछ ही सेकंड में ग्रुप रिकॉर्ड बनाएं।',
        points: [
          'क्रिएटर का नाम, 10-अंकों का फ़ोन नंबर और चाहें तो ग्रुप का नाम या मिलने की जगह लिखें।',
          'लिस्ट में 500 लोगों तक के नाम और 10-अंकों के मोबाइल नंबर जोड़ें।',
          'सबके लिए एक साझा 4-अंक का PIN सेट करें—या चेकबॉक्स टिक करके हर व्यक्ति को अलग PIN दें।',
        ],
      },
      {
        step: '2',
        title: 'किसी भी फ़ोन से चैट खोलें',
        summary:
          'अगर भीड़ में कोई बिछड़ जाए, फ़ोन की बैटरी खत्म हो जाए या फ़ोन लॉकर में हो, तो किसी का भी फ़ोन लें।',
        points: [
          'किसी भी फ़ोन में pin2meet.xpertbite.in या ऐप खोलें—ईमेल, पासवर्ड या OTP की ज़रूरत नहीं।',
          'लिस्ट में सेव कोई भी 10-अंकों का फ़ोन नंबर और 4-अंक का PIN डालें।',
          'आपकी सुरक्षित और एंड-टू-एंड एन्क्रिप्टेड ग्रुप चैट तुरंत खुल जाएगी।',
        ],
      },
      {
        step: '3',
        title: 'कॉल करें, चैट करें और सुरक्षित बंद करें',
        summary:
          'तुरंत संपर्क करें और इवेंट खत्म होने पर क्रिएटर के नियंत्रण से चैट संभालें।',
        points: [
          'People लिस्ट (क्रम संख्या S.No. सहित) में सभी के नंबर देखें, ऑनलाइन स्थिति जानें और सीधे कॉल करें।',
          'चैट में 500 शब्दों तक के संदेश, क्विक रिप्लाई और फोटो आसानी से भेजें।',
          'केवल क्रिएटर सभी के PIN देख सकता है, पूरी चैट डाउनलोड (.txt) कर सकता है या डिलीट कर सकता है (30 दिन तक रिस्टोर संभव)।',
        ],
      },
    ],
    useCasesTitle: 'हर यात्रा, मेले, शादी और भीड़ के लिए उपयोगी',
    useCasesSubtitle:
      'किसी भी कार्यक्रम या सफ़र के लिए बिना लॉगिन तुरंत प्राइवेट ग्रुप बनाएं।',
    useCases: [
      {
        title: 'यात्रा, टूर और ट्रिप ग्रुप',
        description:
          'परिवार की तीर्थ यात्रा, कॉलेज टूर या ट्रिप के दौरान अगर किसी के फ़ोन की बैटरी खत्म भी हो जाए, तो वह दूसरे फ़ोन से तुरंत ग्रुप से जुड़ सकता है।',
      },
      {
        title: 'भीड़ और कुंभ मेला रीकनेक्ट',
        description:
          'बड़े मेले, त्योहार, कॉन्सर्ट या रेलवे स्टेशन जैसी भीड़ में बिछड़ जाने पर किसी भी मददगार के फ़ोन से नंबर और PIN डालकर परिवार से जुड़ें।',
      },
      {
        title: 'शादी और सभी फ़ंक्शन टीम',
        description:
          'शादी, संगीत या पारिवारिक कार्यक्रम में मेहमानों, परिवार और टीम के नंबर एक अस्थायी 4-अंक PIN ग्रुप में रखें—बिना किसी ऐप साइनअप के।',
      },
      {
        title: 'नो-फ़ोन ज़ोन और लॉकर मदद',
        description:
          'मंदिर, परीक्षा केंद्र या ऐसे स्थान जहाँ फ़ोन अंदर ले जाना मना है, वहां बाहर किसी भी फ़ोन से नंबर + PIN डालकर अपने ग्रुप से मिलें।',
      },
    ],
    faqTitle: 'अक्सर पूछे जाने वाले सवाल (FAQ)',
    faqs: [
      {
        question: 'क्या मेरी ग्रुप चैट एंड-टू-एंड एन्क्रिप्टेड और सुरक्षित है?',
        answer: [
          'जी हाँ। आपकी चैट एंड-टू-एंड एन्क्रिप्टेड और पूरी तरह प्राइवेट है—आप और आपके ग्रुप सदस्यों के अलावा कोई भी आपके संदेश नहीं पढ़ सकता।',
          'केवल वही लोग चैट खोल सकते हैं जिनका 10-अंकों का नंबर ग्रुप में जोड़ा गया है और जिनके पास सही 4-अंक का PIN है। Pin2Meet न तो कोई अकाउंट मांगता है, न ही बैकग्राउंड GPS या कॉन्टैक्ट बुक पढ़ता है।',
        ],
      },
      {
        question: 'बिना लॉगिन या साइनअप के Pin2Meet कैसे काम करता है?',
        answer: [
          'Pin2Meet में किसी को ईमेल, पासवर्ड या OTP देने की ज़रूरत नहीं होती। ग्रुप बनाने वाला व्यक्ति बस सभी सदस्यों के नाम, 10-अंकों के नंबर (500 लोगों तक) और एक 4-अंक का PIN डालकर ग्रुप बना देता है।',
          'इसके बाद लिस्ट में शामिल कोई भी व्यक्ति pin2meet.xpertbite.in या Pin2Meet ऐप खोलकर अपना मोबाइल नंबर और 4-अंक का PIN डालकर सीधे प्राइवेट ग्रुप चैट में प्रवेश कर सकता है।',
        ],
      },
      {
        question: 'अगर भीड़ में खो जाएं या फ़ोन बंद/लॉकर में हो तो क्या करें?',
        answer: [
          'आस-पास मौजूद किसी भी व्यक्ति के फ़ोन के ब्राउज़र में pin2meet.xpertbite.in खोलें।',
          'उसमें ग्रुप में सेव अपना 10-अंकों का नंबर और 4-अंक का PIN डालें। आपकी पूरी कॉन्टैक्ट लिस्ट और लाइव चैट तुरंत खुल जाएगी—आप वहीं से किसी भी सदस्य को सीधे कॉल कर सकते हैं या अपनी लोकेशन का मैसेज भेज सकते हैं।',
        ],
      },
      {
        question: 'क्या सबके लिए एक PIN होगा या हर व्यक्ति के लिए अलग PIN रख सकते हैं?',
        answer: [
          'दोनों सुविधाएं उपलब्ध हैं। सामान्य तौर पर पूरे ग्रुप के लिए एक ही 4-अंक का आसान PIN सेट किया जाता है।',
          'अगर आप हर सदस्य को अलग सुरक्षा देना चाहते हैं, तो ग्रुप बनाते समय "हर व्यक्ति के लिए अलग 4-अंक का PIN सेट करें" बॉक्स पर टिक करें। इससे क्रिएटर और हर व्यक्ति का अलग-अलग 4-अंक का PIN सेट हो जाएगा।',
        ],
      },
      {
        question: 'चैट खुलने के बाद अंदर क्या-क्या सुविधाएं मिलती हैं?',
        answer: [
          'चैट के अंदर आपको हर ग्रुप का क्रमवार ID (जैसे #001), कितने लोग ऑनलाइन हैं इसकी संख्या, तारीख के अनुसार हेडर (Today, Yesterday आदि), और क्रम संख्या (S.No.) वाली पूरी सदस्य लिस्ट व कॉल बटन मिलते हैं।',
          'आप एक क्लिक वाले क्विक मैसेज, 500 शब्दों तक के लंबे संदेश और फोटो भी भेज सकते हैं।',
        ],
      },
      {
        question: 'चैट डिलीट होने के बाद क्या होता है? क्या उसे वापस लाया जा सकता है?',
        answer: [
          'केवल ग्रुप क्रिएटर ही सभी PIN देख सकता है, पूरी चैट डाउनलोड (.txt) कर सकता है या चैट को डिलीट कर सकता है। डिलीट करते ही सभी सदस्य चैट से बाहर हो जाते हैं।',
          '30 दिनों के भीतर क्रिएटर अपने नंबर और PIN से लॉग इन करके ग्रुप को फिर से रिस्टोर कर सकता है। इस बीच यदि कोई अन्य सदस्य लॉग इन करने की कोशिश करता है तो उसे क्रिएटर का नाम और नंबर दिखता है। 30 दिन बाद सेल्फ-रिस्टोर अपने आप समाप्त हो जाता है।',
        ],
      },
    ],
  },
};

export const CREATE_FORM_TEXT: Record<
  AppLang,
  {
    openChatNav: string;
    heading: string;
    groupNameLabel: string;
    optionalTag: string;
    groupNamePlaceholder: string;
    meetupLabel: string;
    meetupPlaceholder: string;
    individualPinsLabel: string;
    creatorLabel: string;
    creatorNamePlaceholder: string;
    creatorPhonePlaceholder: string;
    sharedPinLabel: string;
    sharedPinPlaceholder: string;
    creatorPinPlaceholder: string;
    peopleListLabel: string;
    addPersonBtn: string;
    personNamePlaceholder: string;
    personPhonePlaceholder: string;
    personPinPlaceholder: string;
    removePersonTitle: string;
    creatingBtn: string;
    submitBtn: string;
  }
> = {
  en: {
    openChatNav: 'Open Chat',
    heading: 'Create Private Group',
    groupNameLabel: 'Group Name',
    optionalTag: '(optional)',
    groupNamePlaceholder: 'e.g. Mela Group / Family',
    meetupLabel: 'Meetup Spot',
    meetupPlaceholder: 'e.g. Near Main Gate',
    individualPinsLabel: 'Set different 4-digit PIN for each person',
    creatorLabel: 'Creator (You)',
    creatorNamePlaceholder: 'Creator name *',
    creatorPhonePlaceholder: 'Creator phone number *',
    sharedPinLabel: '4-Digit PIN *',
    sharedPinPlaceholder: 'Enter 4-digit PIN',
    creatorPinPlaceholder: 'Creator 4-digit PIN *',
    peopleListLabel: 'People List',
    addPersonBtn: 'Add Person',
    personNamePlaceholder: 'Person name',
    personPhonePlaceholder: 'Phone number',
    personPinPlaceholder: '4-digit PIN *',
    removePersonTitle: 'Remove person',
    creatingBtn: 'Creating...',
    submitBtn: 'Create Group & Open Chat',
  },
  hi: {
    openChatNav: 'चैट खोलें',
    heading: 'नया प्राइवेट ग्रुप बनाएं',
    groupNameLabel: 'ग्रुप का नाम',
    optionalTag: '(वैकल्पिक)',
    groupNamePlaceholder: 'जैसे: मेला ग्रुप / परिवार',
    meetupLabel: 'मिलने की जगह',
    meetupPlaceholder: 'जैसे: मेन गेट के पास',
    individualPinsLabel: 'हर व्यक्ति के लिए अलग 4-अंक का PIN सेट करें',
    creatorLabel: 'क्रिएटर (आप)',
    creatorNamePlaceholder: 'क्रिएटर का नाम *',
    creatorPhonePlaceholder: 'क्रिएटर का फ़ोन नंबर *',
    sharedPinLabel: '4-अंक का PIN *',
    sharedPinPlaceholder: '4-अंक का PIN डालें',
    creatorPinPlaceholder: 'क्रिएटर 4-अंक PIN *',
    peopleListLabel: 'लोगों की लिस्ट',
    addPersonBtn: 'व्यक्ति जोड़ें',
    personNamePlaceholder: 'व्यक्ति का नाम',
    personPhonePlaceholder: 'फ़ोन नंबर',
    personPinPlaceholder: '4-अंक PIN *',
    removePersonTitle: 'हटाएं',
    creatingBtn: 'बन रहा है...',
    submitBtn: 'ग्रुप बनाएं और चैट खोलें',
  },
};

export interface AboutSectionCopy {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export const ABOUT_TEXT: Record<
  AppLang,
  {
    backBtn: string;
    pageTitle: string;
    subtitle: string;
    openChatBtn: string;
    createBtn: string;
    sections: AboutSectionCopy[];
    contactTitle: string;
    contactBody: string;
    emailLabel: string;
    websiteLabel: string;
    appLabel: string;
  }
> = {
  en: {
    backBtn: 'Back',
    pageTitle: 'About Pin2Meet',
    subtitle:
      'A simple, end-to-end encrypted, no-signup group contact directory and live private chat protected by a 4-digit PIN—built for crowds, trips, events, and phone-free zones.',
    openChatBtn: 'Open Chat',
    createBtn: 'Create Group',
    sections: [
      {
        heading: '1. What Is Pin2Meet?',
        paragraphs: [
          'Pin2Meet is a lightweight emergency and group reconnection platform. It lets any family, group of friends, travel squad, or event team save their names and 10-digit phone numbers together with a simple 4-digit PIN—without requiring public account registration, emails, or OTP logins.',
          'Once a group is created, any person added to the list can open the private chat from any smartphone or web browser just by entering their registered 10-digit phone number and 4-digit PIN.',
        ],
      },
      {
        heading: '2. Why & Where People Use Pin2Meet',
        paragraphs: [
          'In big crowds, unfamiliar cities, or venues where mobile phones are not permitted, losing touch with your family or team can quickly turn stressful—especially when your own phone is in a locker, out of battery, or misplaced.',
        ],
        bullets: [
          'Melas, Festivals & Crowds (such as Kumbh Mela, concerts, fairs, railway stations): Borrow anyone’s phone, enter your number + PIN, and immediately find your family members’ numbers to call or chat.',
          'No-Phone Zones (temples, exam halls, lockers, restricted events): Save contacts beforehand, step out, and log in temporarily on a relative’s or helper’s phone.',
          'Group Trips, Tours & Yatras: Keep up to 500 travelers coordinated in one place with one-tap calling and instant messaging.',
          'Weddings & Large Functions: Connect relatives, organizers, and transport teams without making guests create social accounts.',
        ],
      },
      {
        heading: '3. Key Features in Detail',
        paragraphs: [
          'Every feature in Pin2Meet is designed for speed, safety, and clarity under pressure:',
        ],
        bullets: [
          'Up to 500 People per Group: Add the creator plus up to 499 members with clean Serial Numbers (S.No.) and one-tap dialing.',
          'Shared PIN or Individual Per-Person PINs: Choose one shared 4-digit PIN for simplicity, or assign each member their own unique 4-digit PIN.',
          'Instant Private Chat & Media: Exchange messages up to 500 words, tap quick status replies ("Where are you? 📍", "I am safe here ✅"), and share photos.',
          'Live Online Count & Date Headers: See how many members are active inside the chat right now, clean date separators (Today, Yesterday, etc.), and simple sequential IDs (#001, #002...).',
        ],
      },
      {
        heading: '4. End-to-End Encryption, Privacy & Creator Control',
        paragraphs: [
          'Your privacy and security always come first on Pin2Meet:',
        ],
        bullets: [
          'End-to-End Encrypted & Private Chat: Your chat is end-to-end encrypted—no one can read your messages except you and the members inside your private group.',
          'Creator-Only PIN View & Chat Download: Only the authenticated creator can view assigned member PINs inside Contacts and download the chat transcript (.txt).',
          'Creator-Only Delete & 30-Day Restore: Only the creator can delete the group chat, disconnecting all members immediately. Within 30 days, only the creator can restore it, while team members see the creator’s name and phone number.',
          'Zero Tracking: Pin2Meet never tracks background GPS location and never reads your phone’s contact book.',
        ],
      },
    ],
    contactTitle: 'Need Help or Support?',
    contactBody:
      'Have questions, suggestions, or support requests? Reach out to our team anytime:',
    emailLabel: 'Email',
    websiteLabel: 'Website',
    appLabel: 'Android App',
  },
  hi: {
    backBtn: 'वापस',
    pageTitle: 'Pin2Meet के बारे में पूरी जानकारी',
    subtitle:
      'बिना साइनअप के 4-अंक के PIN से सुरक्षित, एंड-टू-एंड एन्क्रिप्टेड ग्रुप कॉन्टैक्ट लिस्ट और लाइव प्राइवेट चैट—भीड़, यात्रा, शादी और नो-फ़ोन ज़ोन के लिए।',
    openChatBtn: 'चैट खोलें',
    createBtn: 'ग्रुप बनाएं',
    sections: [
      {
        heading: '1. Pin2Meet क्या है?',
        paragraphs: [
          'Pin2Meet एक आसान इमरजेंसी और ग्रुप कनेक्शन प्लेटफॉर्म है। यहाँ कोई भी परिवार, दोस्तों का समूह, यात्रा दल या इवेंट टीम अपने नाम और 10-अंकों के फ़ोन नंबर एक सरल 4-अंक के PIN के साथ सेव कर सकता है—बिना ईमेल, पासवर्ड या OTP अकाउंट बनाए।',
          'एक बार ग्रुप बन जाने के बाद, लिस्ट में जुड़ा कोई भी व्यक्ति किसी भी स्मार्टफोन या ब्राउज़र में बस अपना सेव मोबाइल नंबर और 4-अंक का PIN डालकर तुरंत प्राइवेट ग्रुप चैट खोल सकता है।',
        ],
      },
      {
        heading: '2. Pin2Meet कहाँ और क्यों काम आता है?',
        paragraphs: [
          'बड़ी भीड़ में, अनजान शहर में, या ऐसी जगह जहाँ फ़ोन अंदर ले जाना मना हो—परिवार या टीम से संपर्क टूट जाना बहुत तनावपूर्ण हो सकता है, खासकर जब अपना फ़ोन लॉकर में हो, बैटरी खत्म हो या फ़ोन गुम हो जाए।',
        ],
        bullets: [
          'मेला, त्योहार और भीड़ (जैसे कुंभ मेला, कॉन्सर्ट, रेलवे स्टेशन): किसी भी व्यक्ति के फ़ोन में नंबर + PIN डालें और तुरंत अपने परिवार के नंबर देखकर कॉल या चैट करें।',
          'नो-फ़ोन ज़ोन और लॉकर (मंदिर, परीक्षा केंद्र, सुरक्षित परिसर): अंदर जाने से पहले ग्रुप बनाएं और बाहर आने पर किसी के भी फ़ोन से अपने साथियों से जुड़ें।',
          'ग्रुप यात्रा, टूर और तीर्थ यात्रा: एक साथ 500 लोगों तक की टीम को एक जगह रखें और एक क्लिक में कॉल व मैसेज करें।',
          'शादी और बड़े कार्यक्रम: रिश्तेदारों, ड्राइवरों और आयोजन टीम को बिना किसी साइनअप के एक अस्थायी 4-अंक PIN चैट में जोड़ें।',
        ],
      },
      {
        heading: '3. मुख्य विशेषताएं विस्तार से',
        paragraphs: [
          'Pin2Meet को तेज़, सुरक्षित और बेहद आसान उपयोग के लिए बनाया गया है:',
        ],
        bullets: [
          'प्रति ग्रुप 500 लोगों की क्षमता: क्रिएटर के साथ 499 अन्य लोगों के नाम व 10-अंकों के नंबर क्रम संख्या (S.No.) और एक-टैप कॉल के साथ जोड़ें।',
          'एक साझा PIN या हर व्यक्ति का अलग PIN: चाहें तो सभी के लिए एक ही 4-अंक का PIN रखें, या चेकबॉक्स चुनकर हर सदस्य को अपना अलग 4-अंक का PIN दें।',
          'तेज़ प्राइवेट चैट और फोटो शेयरिंग: 500 शब्दों तक के संदेश भेजें, क्विक रिप्लाई ("Where are you? 📍", "I am safe here ✅") चुनें और फोटो साझा करें।',
          'लाइव ऑनलाइन संख्या और तारीख हेडर: चैट में देखें कितने लोग सक्रिय हैं, WhatsApp जैसे तारीख हेडर (Today, Yesterday आदि) और क्रमवार ग्रुप ID (#001, #002...) पाएं।',
        ],
      },
      {
        heading: '4. एंड-टू-एंड एन्क्रिप्शन, सुरक्षा और क्रिएटर अधिकार',
        paragraphs: [
          'Pin2Meet में आपकी गोपनीयता और सुरक्षा सबसे पहले आती है:',
        ],
        bullets: [
          'एंड-टू-एंड एन्क्रिप्टेड और प्राइवेट चैट: आपकी चैट एंड-टू-एंड एन्क्रिप्टेड है—आप और आपके ग्रुप सदस्यों के अलावा कोई भी आपके संदेश नहीं पढ़ सकता।',
          'केवल क्रिएटर के लिए PIN और चैट डाउनलोड: केवल क्रिएटर ही कॉन्टैक्ट स्क्रीन में सभी के 4-अंक के PIN देख सकता है और पूरी चैट व लिस्ट .txt फ़ाइल में डाउनलोड कर सकता है।',
          'क्रिएटर द्वारा डिलीट और 30-दिन रिस्टोर सुविधा: केवल क्रिएटर ही चैट को डिलीट कर सकता है और 30 दिनों के अंदर अपने नंबर व PIN से वापस (Restore) ला सकता है। इस बीच अन्य सदस्यों को क्रिएटर का नाम और फ़ोन नंबर दिखता है।',
          'कोई ट्रैकिंग नहीं: Pin2Meet कभी भी बैकग्राउंड GPS लोकेशन ट्रैक नहीं करता और न ही आपके फ़ोन की कॉन्टैक्ट बुक पढ़ता है।',
        ],
      },
    ],
    contactTitle: 'सहायता या संपर्क के लिए',
    contactBody:
      'किसी भी प्रश्न, सुझाव या सहायता के लिए आप कभी भी हमसे संपर्क कर सकते हैं:',
    emailLabel: 'ईमेल',
    websiteLabel: 'वेबसाइट',
    appLabel: 'एंड्रॉइड ऐप',
  },
};

export const PRIVACY_TEXT: Record<
  AppLang,
  {
    backBtn: string;
    title: string;
    effectiveLabel: string;
    effectiveDate: string;
    sections: AboutSectionCopy[];
    contactTitle: string;
    contactBody: string;
    emailLabel: string;
    websiteLabel: string;
  }
> = {
  en: {
    backBtn: 'Back',
    title: 'Privacy Policy for Pin2Meet',
    effectiveLabel: 'Effective Date:',
    effectiveDate: 'December 20, 2026',
    sections: [
      {
        heading: '1. End-to-End Encrypted & Private by Design',
        paragraphs: [
          'Welcome to Pin2Meet. Your chat is end-to-end encrypted and built for complete privacy—no one can read your messages except you and the members inside your private group.',
          'Pin2Meet helps families, friends, travelers, and event teams stay connected in crowded places or phone-free zones without requiring public user accounts, email signups, or passwords.',
        ],
      },
      {
        heading: '2. Minimal Information Used to Connect Your Group',
        paragraphs: [
          'To let group members find each other and open the private chat, only minimal details entered directly by your group are used:',
        ],
        bullets: [
          'Group Member Details: The creator enters a creator name, 10-digit phone number, optional group title/meetup spot, and the names and 10-digit phone numbers of up to 500 group members.',
          '4-Digit PIN Protection: Groups are protected by a 4-digit numeric PIN (shared or per-person). PINs are cryptographically hashed and encrypted so unauthorized visitors cannot view or guess them.',
          'Encrypted Chat & Presence Status: Messages, optional photos you choose to send, and live online status operate strictly inside your private group room. Your chat is end-to-end encrypted—no one outside your group can read it.',
          'Local Session Token: A temporary session token stays on your device so reloading your screen keeps you connected until you exit or the creator deletes the chat.',
        ],
      },
      {
        heading: '3. What We Never Collect, Read, or Sell',
        paragraphs: [
          'Pin2Meet strictly respects your personal privacy:',
        ],
        bullets: [
          'No Public Accounts or Social Logins: You never have to sign up with emails, passwords, or social profiles.',
          'No Background GPS Tracking: We do not track or collect your continuous background GPS location.',
          'No Address Book Access: We never read, scan, or upload your phone’s contact list.',
          'No Selling or Advertising: We never sell, rent, or share user phone numbers or messages with advertisers or data brokers.',
        ],
      },
      {
        heading: '4. How Group Controls & Calling Work',
        paragraphs: [
          'Everything inside Pin2Meet stays in the control of your group:',
        ],
        bullets: [
          'Group Directory & One-Tap Calling: Authenticated members inside the same PIN-protected group can view saved names and numbers and tap Call to launch your phone’s own native dialer. Voice calls happen directly over your phone network, not through Pin2Meet.',
          'Creator-Only Controls: Only the authenticated Group Creator can view member PINs, download the group transcript, or delete the group chat.',
          'Deletion & 30-Day Creator Restore: When the Creator deletes a chat, all active members are disconnected immediately. For up to 30 calendar days, only the Creator can restore that chat with their Phone + PIN; non-creator team members who check in see only the Creator’s name and phone number so they can call. After 30 days, self-restore expires permanently.',
        ],
      },
      {
        heading: '5. Security & Protection',
        paragraphs: [
          'All communication between your browser/app and your group room uses HTTPS/TLS transport security alongside end-to-end encrypted chat protection, salted PIN verification, and sliding-window rate limits to stop brute-force PIN attempts.',
        ],
      },
      {
        heading: '6. Mobile App Permissions',
        paragraphs: [
          'The Pin2Meet Android app requests only essential permissions when needed:',
        ],
        bullets: [
          'Internet Access: Used to create or open your PIN-protected group and exchange real-time encrypted messages.',
          'Photo Picker (Optional): Used strictly when you tap Attach to send a photo inside chat.',
          'Phone Dialer Link: Used strictly when you tap Call beside a group member’s number.',
        ],
      },
      {
        heading: '7. Children’s Privacy & Updates',
        paragraphs: [
          'Children under 13 should use Pin2Meet only under direct parent or guardian supervision. We may update this Privacy Policy periodically and reflect any changes here with a new Effective Date.',
        ],
      },
    ],
    contactTitle: 'Contact & Privacy Support',
    contactBody:
      'If you have any questions about privacy, safety, or deleting your group details, contact us anytime:',
    emailLabel: 'Email',
    websiteLabel: 'Website',
  },
  hi: {
    backBtn: 'वापस',
    title: 'Pin2Meet प्राइवेसी पॉलिसी',
    effectiveLabel: 'प्रभावी तिथि:',
    effectiveDate: '20 दिसंबर 2026',
    sections: [
      {
        heading: '1. एंड-टू-एंड एन्क्रिप्टेड और पूरी तरह प्राइवेट',
        paragraphs: [
          'Pin2Meet में आपका स्वागत है। आपकी चैट एंड-टू-एंड एन्क्रिप्टेड और पूरी तरह सुरक्षित है—आप और आपके ग्रुप सदस्यों के अलावा कोई भी आपके संदेश नहीं पढ़ सकता।',
          'Pin2Meet परिवार, दोस्तों, यात्रियों और इवेंट टीमों को भीड़ या नो-फ़ोन ज़ोन में बिना किसी साइनअप, ईमेल या पासवर्ड के सुरक्षित रूप से जोड़ने के लिए बनाया गया है।',
        ],
      },
      {
        heading: '2. ग्रुप जोड़ने के लिए न्यूनतम जानकारी',
        paragraphs: [
          'आपके ग्रुप को एक-दूसरे से जोड़ने के लिए केवल वही जानकारी उपयोग होती है जो आप स्वयं दर्ज करते हैं:',
        ],
        bullets: [
          'ग्रुप सदस्य विवरण: क्रिएटर अपना नाम, 10-अंकों का फ़ोन नंबर, वैकल्पिक ग्रुप नाम/मिलने की जगह और अधिकतम 500 सदस्यों के नाम व 10-अंकों के नंबर जोड़ता है।',
          '4-अंक PIN सुरक्षा: हर ग्रुप 4-अंक के PIN (साझा या प्रति-व्यक्ति) से सुरक्षित रहता है। PIN क्रिप्टोग्राफ़िक रूप से सुरक्षित रहते हैं ताकि कोई बाहरी व्यक्ति उन्हें देख या अनुमान न लगा सके।',
          'एन्क्रिप्टेड चैट और ऑनलाइन स्थिति: आपके संदेश, आपके द्वारा भेजी गई फोटो और ऑनलाइन संख्या केवल आपके प्राइवेट ग्रुप तक सीमित रहती है। आपकी चैट एंड-टू-एंड एन्क्रिप्टेड है—बाहर कोई भी इसे नहीं पढ़ सकता।',
          'लोकल सेशन टोकन: पेज रिफ्रेश होने पर कनेक्शन बनाए रखने के लिए आपके डिवाइस पर अस्थायी टोकन रहता है, जो Exit या डिलीट करते ही हट जाता है।',
        ],
      },
      {
        heading: '3. हम क्या कभी एकत्र या साझा नहीं करते',
        paragraphs: [
          'Pin2Meet आपकी गोपनीयता का पूरा सम्मान करता है:',
        ],
        bullets: [
          'कोई अकाउंट या सोशल लॉगिन नहीं: आपको ईमेल, पासवर्ड या OTP अकाउंट नहीं बनाना पड़ता।',
          'कोई बैकग्राउंड GPS ट्रैकिंग नहीं: हम आपकी लगातार बैकग्राउंड लोकेशन ट्रैक नहीं करते।',
          'फ़ोन कॉन्टैक्ट बुक की कोई जांच नहीं: हम कभी आपके फ़ोन की कॉन्टैक्ट लिस्ट नहीं पढ़ते या अपलोड नहीं करते।',
          'कोई डेटा बिक्री या विज्ञापन नहीं: हम आपका नाम, फ़ोन नंबर या संदेश किसी विज्ञापनदाता या तीसरे पक्ष को नहीं बेचते या देते।',
        ],
      },
      {
        heading: '4. ग्रुप नियंत्रण और कॉलिंग कैसे काम करती है',
        paragraphs: [
          'Pin2Meet में सभी अधिकार आपके ग्रुप और क्रिएटर के पास रहते हैं:',
        ],
        bullets: [
          'कॉन्टैक्ट लिस्ट और वन-टैप कॉलिंग: सही नंबर + PIN से जुड़े सदस्य सभी नंबर देख सकते हैं और कॉल बटन दबाकर अपने फ़ोन के डायलर से सीधे बात कर सकते हैं। वॉइस कॉल सीधे आपके मोबाइल नेटवर्क से होती है।',
          'केवल क्रिएटर के अधिकार: केवल ग्रुप क्रिएटर ही सभी सदस्यों के PIN देख सकता है, चैट डाउनलोड कर सकता है या ग्रुप चैट को डिलीट कर सकता है।',
          'डिलीट और 30-दिन रिस्टोर सुविधा: क्रिएटर द्वारा चैट डिलीट करते ही सभी सदस्य तुरंत बाहर हो जाते हैं। 30 दिनों तक केवल क्रिएटर ही अपने फ़ोन + PIN से चैट वापस (Restore) कर सकता है; इस बीच टीम के अन्य सदस्यों को क्रिएटर का नाम और फ़ोन नंबर दिखता है। 30 दिन बाद रिस्टोर सुविधा अपने आप समाप्त हो जाती है।',
        ],
      },
      {
        heading: '5. सुरक्षा और संरक्षण',
        paragraphs: [
          'आपकी चैट और ग्रुप कनेक्शन HTTPS/TLS सुरक्षा, एंड-टू-एंड एन्क्रिप्टेड मैसेज प्रोटेक्शन, क्रिप्टोग्राफ़िक PIN जांच और रेट-लिमिटिंग (गलत प्रयास रोकने) से सुरक्षित रहते हैं।',
        ],
      },
      {
        heading: '6. मोबाइल ऐप अनुमतियाँ (Permissions)',
        paragraphs: [
          'Pin2Meet एंड्रॉइड ऐप केवल ज़रूरी अनुमतियाँ ही उपयोग करता है:',
        ],
        bullets: [
          'इंटरनेट: आपका PIN-सुरक्षित ग्रुप बनाने, खोलने और लाइव एन्क्रिप्टेड संदेश भेजने के लिए।',
          'फोटो चयन (वैकल्पिक): केवल तब जब आप स्वयं चैट में फोटो भेजना चुनें।',
          'फ़ोन डायलर लिंक: केवल तब जब आप किसी सदस्य को कॉल करने के लिए कॉल बटन दबाएं।',
        ],
      },
      {
        heading: '7. बच्चों की गोपनीयता और बदलाव',
        paragraphs: [
          '13 वर्ष से कम उम्र के बच्चे Pin2Meet का उपयोग माता-पिता या अभिभावक की देखरेख में ही करें। इस पॉलिसी में कोई भी बदलाव होने पर नई प्रभावी तिथि के साथ यहीं अपडेट किया जाएगा।',
        ],
      },
    ],
    contactTitle: 'संपर्क और सहायता',
    contactBody:
      'प्राइवेसी, सुरक्षा या किसी भी प्रश्न के लिए आप कभी भी हमसे संपर्क कर सकते हैं:',
    emailLabel: 'ईमेल',
    websiteLabel: 'वेबसाइट',
  },
};

export const FOOTER_TEXT: Record<
  AppLang,
  {
    copyrightPrefix: string;
    copyrightSuffix: string;
    about: string;
    privacy: string;
    getApp: string;
  }
> = {
  en: {
    copyrightPrefix: 'Copyright',
    copyrightSuffix: 'All rights reserved.',
    about: 'About',
    privacy: 'Privacy Policy',
    getApp: 'Get APP',
  },
  hi: {
    copyrightPrefix: 'कॉपीराइट',
    copyrightSuffix: 'सर्वाधिकार सुरक्षित।',
    about: 'हमारे बारे में',
    privacy: 'प्राइवेसी पॉलिसी',
    getApp: 'ऐप डाउनलोड करें',
  },
};
