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
    faqSubtitle: string;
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
    joinTitle: 'Find Your Group & Open Chat',
    joinSubtitle: 'Enter your saved 10-digit phone number and 4-digit PIN.',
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
        title: 'Creator-Controlled Cleanup',
        description:
          'Once everyone meets up safely, only the creator can log in with their phone & delete the chat.',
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
          'Your private group chat room opens automatically with every member already inside.',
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
    faqSubtitle: 'Tap any question below to read a clear, step-by-step explanation.',
    faqs: [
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
          'Inside the chat room, everyone can see the sequential Group ID (such as #001), live count of how many members are currently online, WhatsApp-style date headers (Today, Yesterday, etc.), and the full People list with Serial Numbers (S.No. 1, 2, 3...) and Call buttons.',
          'Members can tap one-click quick phrases (like "Where are you? 📍" or "I am safe here ✅"), write detailed messages up to 500 words, or attach photos cleanly.',
        ],
      },
      {
        question: 'What special controls does only the Group Creator have?',
        answer: [
          'Only the person marked as Creator (logged in with the creator’s phone number and PIN) can: (1) view the shared group PIN and every member’s individual 4-digit PIN inside the Contacts screen, (2) download the entire chat transcript and member list as a .txt file, and (3) delete the group chat when the event ends.',
          'Regular team members never see other members’ private PINs and cannot download the transcript or delete the group.',
        ],
      },
      {
        question: 'What happens after the Creator deletes a chat? Can it be recovered?',
        answer: [
          'Once the Creator deletes the chat, all active users are disconnected immediately. If a regular team member tries to log in within the next 30 days using valid details, Pin2Meet tells them the chat was deleted and displays the Creator’s name and phone number so they can call the Creator (only the Creator can restore it).',
          'If the Creator logs in within 30 days using their creator phone number and PIN, Pin2Meet finds the deleted record by name and lets the Creator restore the full group and old messages in one tap. After 30 days, self-restore expires automatically.',
        ],
      },
    ],
  },
  hi: {
    createBtn: 'बनाएं',
    heroStart: 'भीड़ में बिछड़ गए या पास में फ़ोन नहीं है?',
    heroAccent: 'सेकंडों में अपने लोगों से जुड़ें।',
    heroIntroBeforeUrl: 'बिना किसी साइनअप के। बस 4-अंक के PIN के साथ 500 लोगों के नंबर सेव करें—फिर किसी भी फ़ोन पर',
    heroIntroAfterUrl: 'खोलकर तुरंत कॉल या लाइव चैट करें।',
    tabJoin: 'चैट खोलें',
    tabCreate: 'ग्रुप बनाएं',
    joinTitle: 'अपना ग्रुप खोजें और चैट खोलें',
    joinSubtitle: 'अपना सेव किया गया 10-अंकों का मोबाइल नंबर और 4-अंक का PIN डालें।',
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
          'आपकी प्राइवेट ग्रुप चैट तुरंत खुल जाएगी और सभी सदस्य वहीं जुड़े मिलेंगे।',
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
    faqSubtitle: 'विस्तार से आसान उत्तर पढ़ने के लिए किसी भी सवाल पर क्लिक करें।',
    faqs: [
      {
        question: 'बिना लॉगिन या साइनअप के Pin2Meet कैसे काम करता है?',
        answer: [
          'Pin2Meet में किसी को ईमेल, पासवर्ड या OTP देने की ज़रूरत नहीं होती। ग्रुप बनाने वाला व्यक्ति बस सभी सदस्यों के नाम, 10-अंकों के नंबर (500 लोगों तक) और एक 4-अंक का PIN डालकर रिकॉर्ड बना देता है।',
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
          'अगर आप हर सदस्य को अलग सुरक्षा देना चाहते हैं, तो ग्रुप बनाते समय "Set different 4-digit PIN for each person" वाले बॉक्स पर टिक करें। इससे क्रिएटर और हर व्यक्ति का अलग-अलग 4-अंक का PIN सेट हो जाएगा।',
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
        question: 'ग्रुप क्रिएटर के पास कौन-कौन से विशेष अधिकार होते हैं?',
        answer: [
          'केवल ग्रुप क्रिएटर (अपने नंबर और PIN से लॉग इन करने पर) ही: (1) कॉन्टैक्ट लिस्ट में ग्रुप PIN और हर सदस्य का अलग PIN देख सकता है, (2) पूरी चैट और नंबरों की लिस्ट को .txt फ़ाइल में डाउनलोड कर सकता है, और (3) चैट को डिलीट कर सकता है।',
          'सामान्य सदस्य किसी दूसरे का अलग PIN नहीं देख सकते और न ही चैट डाउनलोड या डिलीट कर सकते हैं।',
        ],
      },
      {
        question: 'चैट डिलीट होने के बाद क्या होता है? क्या उसे वापस लाया जा सकता है?',
        answer: [
          'क्रिएटर द्वारा डिलीट करते ही सभी सदस्य चैट से बाहर हो जाते हैं। अगर अगले 30 दिनों के भीतर कोई सामान्य सदस्य अपने नंबर और PIN से खोलने की कोशिश करता है, तो उसे दिखता है कि चैट डिलीट हो चुकी है और क्रिएटर का नाम व नंबर दिखता है ताकि वह उनसे बात कर सके।',
          'क्रिएटर अपने फ़ोन नंबर और PIN से लॉग इन करके 30 दिनों के अंदर अपने डिलीट किए गए रिकॉर्ड को नाम से खोजकर एक क्लिक में वापस (Restore) कर सकता है। 30 दिन बाद सेल्फ-रिस्टोर अपने आप समाप्त हो जाता है।',
        ],
      },
    ],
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
    pageTitle: string;
    subtitle: string;
    badge: string;
    openChatBtn: string;
    createBtn: string;
    sections: AboutSectionCopy[];
    contactTitle: string;
    contactBody: string;
  }
> = {
  en: {
    pageTitle: 'About Pin2Meet',
    subtitle:
      'A simple, no-signup group contact directory and live private chat protected by a 4-digit PIN—built for crowds, trips, events, and phone-free zones.',
    badge: 'Complete Guide • English & हिन्दी',
    openChatBtn: 'Open Chat',
    createBtn: 'Create Group',
    sections: [
      {
        heading: '1. What Is Pin2Meet?',
        paragraphs: [
          'Pin2Meet (pin2meet.xpertbite.in) is a lightweight emergency and group reconnection platform. It lets any family, group of friends, travel squad, or event team save their names and 10-digit phone numbers together with a simple 4-digit PIN—without requiring public account registration, emails, or OTP logins.',
          'Once a group is created, any person added to the list can open the chat from any smartphone or web browser just by entering their registered 10-digit phone number and 4-digit PIN.',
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
          'Every feature in Pin2Meet is designed for speed and clarity under pressure:',
        ],
        bullets: [
          'Up to 500 People per Group: Add the creator plus up to 499 members with automatic phone normalization and clean Serial Numbers (S.No.).',
          'Shared PIN or Individual Per-Person PINs: Choose one shared 4-digit PIN for simplicity, or assign each member their own unique 4-digit PIN.',
          'Instant Private Chat & Media: Exchange messages up to 500 words, tap quick status replies ("Where are you? 📍", "I am safe here ✅"), and share photos.',
          'Live Online Count & One-Tap Call: See exactly how many members are active inside the chat right now and dial any member directly via your phone’s dialer.',
          'WhatsApp-Style Date Headers & Sequential Group IDs: Chats display clean date dividers (Today, Yesterday, weekday, date) and simple sequential IDs (#001, #002...).',
        ],
      },
      {
        heading: '4. Creator-Only Controls, Privacy & 30-Day Restore',
        paragraphs: [
          'The group creator holds full lifecycle control over the group record:',
        ],
        bullets: [
          'Creator-Only PIN View & Chat Download: Only the authenticated creator can view assigned member PINs inside Contacts and export the complete group chat and contact directory as a .txt file.',
          'Creator-Only Deletion: Only the creator can delete the group chat, which immediately disconnects all members.',
          '30-Day Self-Restore Window: Within 30 calendar days of deletion, the creator can log in with their phone and PIN to restore the full group and messages. Meanwhile, if a regular team member enters their number + PIN, they see the Creator’s name and phone number so they know who can restore it.',
          'Privacy First: Pin2Meet never tracks continuous background GPS and never reads your phone’s address book.',
        ],
      },
    ],
    contactTitle: 'Need Help or Support?',
    contactBody:
      'Have questions, suggestions, or data deletion requests? Reach out to our team anytime:',
  },
  hi: {
    pageTitle: 'Pin2Meet के बारे में पूरी जानकारी',
    subtitle:
      'बिना साइनअप और बिना किसी अकाउंट के, 4-अंक के PIN से सुरक्षित ग्रुप कॉन्टैक्ट लिस्ट और लाइव प्राइवेट चैट—भीड़, यात्रा, शादी और नो-फ़ोन ज़ोन के लिए।',
    badge: 'सम्पूर्ण जानकारी • English & हिन्दी',
    openChatBtn: 'चैट खोलें',
    createBtn: 'ग्रुप बनाएं',
    sections: [
      {
        heading: '1. Pin2Meet क्या है?',
        paragraphs: [
          'Pin2Meet (pin2meet.xpertbite.in) एक आसान इमरजेंसी और ग्रुप कनेक्शन प्लेटफॉर्म है। यहाँ कोई भी परिवार, दोस्तों का समूह, यात्रा दल या इवेंट टीम अपने नाम और 10-अंकों के फ़ोन नंबर एक सरल 4-अंक के PIN के साथ सेव कर सकता है—बिना ईमेल, पासवर्ड या OTP अकाउंट बनाए।',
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
          'Pin2Meet को तेज़ और बेहद आसान उपयोग के लिए बनाया गया है:',
        ],
        bullets: [
          'प्रति ग्रुप 500 लोगों की क्षमता: क्रिएटर के साथ 499 अन्य लोगों के नाम व 10-अंकों के नंबर क्रम संख्या (S.No.) सहित जोड़ें।',
          'एक साझा PIN या हर व्यक्ति का अलग PIN: चाहें तो सभी के लिए एक ही 4-अंक का PIN रखें, या चेकबॉक्स चुनकर हर सदस्य को अपना अलग 4-अंक का PIN दें।',
          'तेज़ प्राइवेट चैट और फोटो शेयरिंग: 500 शब्दों तक के संदेश भेजें, क्विक रिप्लाई ("Where are you? 📍", "I am safe here ✅") चुनें और ज़रूरी फोटो साझा करें।',
          'लाइव ऑनलाइन संख्या और वन-टैप कॉल: चैट में देखें कितने लोग सक्रिय हैं और किसी भी सदस्य के नंबर पर सीधे कॉल करें।',
          'आसान तारीख हेडर और क्रमवार ग्रुप ID: चैट में WhatsApp जैसे तारीख हेडर (Today, Yesterday आदि) और आसान नंबर ID (#001, #002...) मिलते हैं।',
        ],
      },
      {
        heading: '4. क्रिएटर अधिकार, प्राइवेसी और 30-दिन रिस्टोर सुविधा',
        paragraphs: [
          'ग्रुप बनाने वाले (क्रिएटर) के पास पूरा नियंत्रण रहता है:',
        ],
        bullets: [
          'केवल क्रिएटर के लिए PIN और चैट डाउनलोड: केवल क्रिएटर ही कॉन्टैक्ट स्क्रीन में सभी के 4-अंक के PIN देख सकता है और पूरी चैट व नंबर लिस्ट को .txt फ़ाइल में डाउनलोड कर सकता है।',
          'क्रिएटर द्वारा डिलीट: कार्यक्रम पूरा होने पर केवल क्रिएटर ही चैट को डिलीट कर सकता है, जिससे सभी सदस्य तुरंत बाहर हो जाते हैं।',
          '30 दिनों तक रिस्टोर करने की सुविधा: डिलीट करने के 30 दिनों के अंदर क्रिएटर अपने नंबर और PIN से लॉग इन करके पूरा ग्रुप और पुराने मैसेज वापस ला सकता है। इस दौरान कोई अन्य सदस्य लॉग इन करने की कोशिश करे तो उसे क्रिएटर का नाम और फ़ोन नंबर दिखता है।',
          'आपकी गोपनीयता सुरक्षित: Pin2Meet कभी भी बैकग्राउंड GPS लोकेशन ट्रैक नहीं करता और न ही आपके फ़ोन की कॉन्टैक्ट बुक पढ़ता है।',
        ],
      },
    ],
    contactTitle: 'सहायता या संपर्क के लिए',
    contactBody:
      'किसी भी प्रश्न, सुझाव या डेटा हटाने के अनुरोध के लिए आप कभी भी हमसे संपर्क कर सकते हैं:',
  },
};

export const FOOTER_TEXT: Record<
  AppLang,
  {
    copyrightSuffix: string;
    about: string;
    privacy: string;
    help: string;
  }
> = {
  en: {
    copyrightSuffix: 'All rights reserved.',
    about: 'About',
    privacy: 'Privacy Policy',
    help: 'Help',
  },
  hi: {
    copyrightSuffix: 'सर्वाधिकार सुरक्षित।',
    about: 'हमारे बारे में',
    privacy: 'प्राइवेसी पॉलिसी',
    help: 'सहायता',
  },
};
