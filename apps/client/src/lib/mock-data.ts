import type { HealthClass, HealthQuote, InsurerOffer } from "./types";

export interface InsurerLogo { src: string; alt: string; }

/** Insurer logo carousel shown at the top of the home page (1:1 with reference home module). */
export const HOME_INSURER_LOGOS: InsurerLogo[] = [
  { src: "/assets/tawuniya-B7IbVaFm.png", alt: "التعاونية" },
  { src: "/assets/alrajhi-C4q14rsL.png", alt: "الراجحي" },
  { src: "/assets/medgulf-C96jP4b8.png", alt: "ميدغلف" },
  { src: "/assets/malath-Ch-bvVjq.png", alt: "ملاذ" },
  { src: "/assets/GIG-DD9ScrBB.png", alt: "GIG" },
  { src: "/assets/salama-HYy6oou0.png", alt: "سلامة" },
  { src: "/assets/ALJAZIRA-BURZfAhV.png", alt: "الجزيرة" },
  { src: "/assets/amana-RmJBFytx.png", alt: "أمانة" },
  { src: "/assets/Alsagr-6ujvKg7u.png", alt: "الصقر" },
  { src: "/assets/arabian_shield-DINa8qH5.png", alt: "الدرع العربي" },
  { src: "/assets/Mutakamela-CPQrJJcj.png", alt: "المتكاملة" },
  { src: "/assets/gulf_general-E3-xYRwC.png", alt: "الخليج العام" },
  { src: "/assets/Liva-C4x7wRFK.png", alt: "ليفا" },
  { src: "/assets/Alinma_Tokio-Aqnj-23R.png", alt: "الإنماء طوكيو" },
  { src: "/assets/wataniya-idnhwRQl.png", alt: "الوطنية" },
];

/** Reference home "why Taameeni" 3 items (module 960). */
export const WHY_ITEMS = [
  { icon: "medal", title: "الأول في المملكة", desc: "كمنصة رائدة لجميع أنواع التأمين", description: "كمنصة رائدة لجميع أنواع التأمين" },
  { icon: "badge-percent", title: "وجهة واحدة للتأمين", desc: "خيارات متعددة من شركات التأمين وعملية مقارنة وشراء سلسة وسريعة", description: "خيارات متعددة من شركات التأمين وعملية مقارنة وشراء سلسة وسريعة" },
  { icon: "eye", title: "الشفافية والوضوح", desc: "نأخذ الوضوح والبساطة على محمل الجد ونستخدم مصطلحات مباشرة", description: "نأخذ الوضوح والبساطة على محمل الجد ونستخدم مصطلحات مباشرة" },
];

/** Reference home FAQ (module 956). */
export const HOME_FAQ = [
  {
    question: "التأمين ضروري لتجديد الاستمارة؟",
    answer: "نعم، يجب أن يكون لدى المركبة تأمين ساري المفعول لتجديد الاستمارة.",
    q: "التأمين ضروري لتجديد الاستمارة؟",
    a: "نعم، يجب أن يكون لدى المركبة تأمين ساري المفعول لتجديد الاستمارة.",
  },
  {
    question: 'كيف أعرف خصم "نجم" حقي؟',
    answer: "يظهر خصم عدم وجود مطالبات تلقائيًا عند إدخال بياناتك ومقارنة العروض.",
    q: 'كيف أعرف خصم "نجم" حقي؟',
    a: "يظهر خصم عدم وجود مطالبات تلقائيًا عند إدخال بياناتك ومقارنة العروض.",
  },
  {
    question: "وش نظام الرصد الآلي الجديد 2026؟",
    answer: "نظام يرصد المركبات غير المؤمنة آليًا ويصدر مخالفة عليها، لذا احرص على تأمين ساري.",
    q: "وش نظام الرصد الآلي الجديد 2026؟",
    a: "نظام يرصد المركبات غير المؤمنة آليًا ويصدر مخالفة عليها، لذا احرص على تأمين ساري.",
  },
  {
    question: "أقدر ألغي التأمين وأرجع فلوسي؟",
    answer: "نعم، يمكنك إلغاء الوثيقة واسترداد المبلغ المتبقي حسب شروط شركة التأمين.",
    q: "أقدر ألغي التأمين وأرجع فلوسي؟",
    a: "نعم، يمكنك إلغاء الوثيقة واسترداد المبلغ المتبقي حسب شروط شركة التأمين.",
  },
  {
    question: "هل هيئة التأمين توحد الأسعار؟",
    answer: "لا، تختلف الأسعار بين الشركات، ولهذا نوفر لك المقارنة بينها في مكان واحد.",
    q: "هل هيئة التأمين توحد الأسعار؟",
    a: "لا، تختلف الأسعار بين الشركات، ولهذا نوفر لك المقارنة بينها في مكان واحد.",
  },
  {
    question: "كم مدة صلاحية وثيقة التأمين؟",
    answer: "مدة الوثيقة عادة سنة كاملة من تاريخ الإصدار.",
    q: "كم مدة صلاحية وثيقة التأمين؟",
    a: "مدة الوثيقة عادة سنة كاملة من تاريخ الإصدار.",
  },
];

/** Reference home insurance type selector entries (module 945). */
export const HOME_INSURANCE_TYPES = [
  {
    type: "new",
    key: "new",
    title: "تأمين أو تجديد تأمين السيارة",
    short: "تأمين أو تجديد",
    icon: "/assets/new.svg",
    description: "اختر هذا إذا كنت تملك المركبة وكانت وثيقة التأمين قد انتهت أو أوشكت على الانتهاء",
  },
  {
    type: "transfer",
    key: "transfer",
    title: "سيارة أشتريها",
    short: "سيارة أشتريها",
    icon: "/assets/new.svg",
    description: "اختر هذا إذا كانت السيارة مستخدمة وتريد نقل ملكيتها.",
  },
  {
    type: "customcard",
    key: "customcard",
    title: "سيارة مستوردة",
    short: "سيارة مستوردة",
    icon: "/assets/custom.svg",
    description: "اختر هذا إذا كانت السيارة جديدة أو لديك شهادة ملكية (حيازة).",
  },
];

/** Reference home promo banners (module 957). */
export const HOME_BANNERS = [
  { alt: "العب تأميني فانتزي", src: "/assets/fantasy-mobile-ar-nDd4_-ci.webp" },
  { alt: "مع تأميني وثيقتك جزء من عطاء مع إحسان", src: "/assets/ehsan-mobile-ar-BTfZb8Eu.webp" },
  { alt: "عروض وخصومات من أكثر من 1000 متجر", src: "/assets/tameeni-offers-ar-HpawujAW.webp" },
  { alt: "تبي هيرو معك", src: "/assets/tameeni-hero-ar-DszFcSgK.webp" },
];

/** Reference home products strip (module 958). */
export const HOME_PRODUCTS = [
  { title: "السيارات", src: "/assets/hero-BX9n69Vx.jpg" },
  { title: "الأخطاء الطبية", src: "/assets/doctor-DvAxE_rX.jpg" },
  { title: "السفر", src: "/assets/hero-BX9n69Vx.jpg" },
  { title: "الإقامة المميزة", src: "/assets/handshake-DxAXnCW1.jpg" },
];

/** Reference home coverage comparison cards (module 959). */
export const HOME_COVERAGE_CARDS = [
  {
    badge: "التغطية الأساسية",
    badgeClass: "bg-muted-foreground/60 text-primary-foreground",
    cardClass: "bg-card",
    title: "ضد الغير (الطرف الثالث)",
    description: "التغطية الأساسية المطلوبة لتجنب المخالفات المرورية",
    items: ["يغطي الأضرار التي قد تتسبب بها مركبتك لطرف ثالث"],
  },
  {
    badge: "أفضل تغطية",
    badgeClass: "bg-chart-4 text-foreground",
    cardClass: "bg-chart-4/10 border-chart-4",
    title: "التأمين الشامل",
    description: "حماية لسيارتك في حال وقوع الحوادث، تغطي تكاليف الإصلاح أو الاستبدال",
    items: [
      "المسؤولية تجاه الغير",
      "إصلاح السيارة",
      "الكوارث الطبيعية",
      "سرقة السيارة",
      "عدم تحمل نسبة استهلاك قطع الغيار",
      "إمكانية التقسيط",
      "الحريق",
      "تعويض الحوادث الشخصية للسائق",
    ],
  },
  {
    badge: "التغطية المخصصة",
    badgeClass: "bg-accent text-foreground",
    cardClass: "bg-card",
    title: "ضد الغير بلس",
    description: "تغطية التأمين ضد الغير مع تغطيات إضافية ومخصصة لحمايتك",
    items: [
      "تغطية سيارة مالك الوثيقة بشروط محددة",
      "تغطيات إضافية مقدمة من شركة التأمين",
    ],
  },
];

/** Legacy alias kept for the auxiliary product/support pages. */
export const HOME_PRODUCT_CARDS = HOME_COVERAGE_CARDS.map((card) => ({
  ...card,
  subtitle: card.description,
  features: card.items,
  note: "",
  cta: "اشتر الآن",
  tone: "primary",
}));

export const OTHER_SERVICES = [
  { title: "التحقق من تاريخ السيارة", desc: "احصل على معلومات حول تاريخ السيارة منذ دخولها المملكة." },
  { title: "خدمات أخرى", desc: "المعلومات الأساسية، تفاصيل السيارة، وتفاصيل الوثيقة." },
];

export const STEP_LABELS = ["المعلومات الأساسية", "تفاصيل السيارة", "تفاصيل الوثيقة"];

/* ---------------- Vehicle makes & models (reference PV component) ---------------- */

export const CAR_MAKES = [
  "أخرى","تويوتا","هيونداي","كيا","نيسان","هوندا","فورد","شيفروليه","مرسيدس","بي إم دبليو","لكزس","جيب",
  "مازدا","شانجان","جيلي","ميتسوبيشي","أودي","فولكس واجن","بورش","رينو","بيجو","سوزوكي","سوبارو","إنفينيتي",
  "كاديلاك","GMC","دودج","لاند روفر","جاكوار","تسلا","MG","هافال","بايك","فاو","شيري","بي واي دي","ماكسيوس","إيسوزو","جنيسيس","رام",
];

export const CAR_MODELS: Record<string, string[]> = {
  "تويوتا": ["كامري","كورولا","يارس","أفالون","راف فور","فورتشنر","لاندكروزر","برادو","هايلكس","هايس"],
  "هيونداي": ["إلنترا","سوناتا","أكسنت","أزيرا","كريتا","توسان","سانتافي","باليسيد"],
  "كيا": ["سيراتو","K5","بيجاس","ريو","سيلتوس","سبورتاج","سورينتو","كارنفال"],
  "نيسان": ["صني","التيما","مكسيما","كيكس","اكس تريل","باترول","نافارا"],
  "هوندا": ["أكورد","سيفيك","سيتي","CR-V","HR-V","بايلوت","أوديسي"],
  "فورد": ["تورس","ايدج","اكسبلورر","إيفرست","تيريتوري","إف-150","موستانج"],
  "شيفروليه": ["كابرس","ماليبو","كابتيفا","ترافيرس","تاهو","سوبربان","سيلفرادو"],
  "مرسيدس": ["A-Class","C-Class","E-Class","S-Class","GLA","GLC","GLE","GLS"],
  "بي إم دبليو": ["الفئة الأولى","الفئة الثالثة","الفئة الخامسة","الفئة السابعة","X1","X3","X5","X7"],
  "لكزس": ["ES","IS","LS","UX","NX","RX","GX","LX"],
  "جيب": ["كومباس","شيروكي","جراند شيروكي","رانجلر","جلاديتور"],
  "مازدا": ["Mazda 2","Mazda 3","Mazda 6","CX-3","CX-30","CX-5","CX-8","CX-9"],
  "ميتسوبيشي": ["Lancer","ASX","Outlander","Pajero","Montero Sport","L200"],
  "أودي": ["A3","A4","A6","A8","Q3","Q5","Q7","Q8"],
  "MG": ["MG5","MG6","ZS","RX5","HS","RX8","One"],
  "هافال": ["Jolion","H6","H9","Dargo"],
  "شانجان": ["CS35","CS75","UNI-K","Eado","Alsvin"],
  "جيلي": ["Emgrand","Coolray","Tugella","Monjaro","Azkarra"],
  "شيري": ["Arrizo 5","Arrizo 6","Tiggo 2","Tiggo 4","Tiggo 7","Tiggo 8"],
  "إيسوزو": ["D-Max","MU-X"],
  "جنيسيس": ["G70","G80","G90","GV70","GV80"],
  "رام": ["1500","2500","3500"],
  "أخرى": ["أخرى"],
};

export const VEHICLE_USES = [
  { value: "personal", label: "شخصي" },
  { value: "commercial", label: "تجاري" },
  { value: "rental", label: "تأجير" },
  { value: "passenger", label: "نقل الركاب أو كريم - أوبر" },
  { value: "cargo", label: "نقل بضائع" },
  { value: "petroleum", label: "نقل مشتقات نفطية" },
];

export const REPAIR_LOCATIONS = ["الورشة", "الوكالة"];

/* ---------------- Motor insurer offers (extracted 1:1 from reference service_bas / service_prem / service_plus) ---------------- */

export const BAS_OFFERS: InsurerOffer[] = [
  {
    "id": "bas-1",
    "compname": "شركة ولاء للتأمين التعاوني",
    "logo": "/assets/photos/walaa.jpg",
    "basePrice": 499,
    "price": 0,
    "options": [
      {
        "id": "bas-1-opt-1",
        "label": "تغطية الحوادث الشخصية للسائق ",
        "price": 0,
        "checked": true
      },
      {
        "id": "bas-1-opt-2",
        "label": "تغطية الحوادث الشخصية للركاب ",
        "price": 0,
        "checked": true
      }
    ]
  },
  {
    "id": "bas-2",
    "compname": "التعاونية",
    "logo": "/assets/photos/altawneih.jpg",
    "basePrice": 734,
    "price": 0,
    "options": [
      {
        "id": "bas-2-opt-1",
        "label": "مساعدة على الطريق",
        "price": 0,
        "checked": true
      }
    ]
  },
  {
    "id": "bas-3",
    "compname": "بروج للتأمين التعاوني",
    "logo": "/assets/photos/buruj.png",
    "basePrice": 820,
    "price": 0,
    "options": [
      {
        "id": "bas-3-opt-1",
        "label": "تغطية الحوادث الشخصية للسائق فقط",
        "price": 0,
        "checked": true
      },
      {
        "id": "bas-3-opt-2",
        "label": "تغطية الحوادث الشخصية للركاب فقط",
        "price": 0,
        "checked": true
      }
    ]
  },
  {
    "id": "bas-4",
    "compname": "سلامة للتأمين",
    "logo": "/assets/photos/salamih.webp",
    "basePrice": 838,
    "price": 0,
    "options": []
  },
  {
    "id": "bas-5",
    "compname": "ميدغلف السعودية",
    "logo": "/assets/photos/medgulf.png",
    "basePrice": 838,
    "price": 0,
    "options": [
      {
        "id": "bas-5-opt-1",
        "label": "مساعدة على الطريق",
        "price": 0,
        "checked": true
      }
    ]
  },
  {
    "id": "bas-6",
    "compname": "متكاملة للتأمين",
    "logo": "/assets/photos/motakamlh.jpg",
    "basePrice": 900,
    "price": 0,
    "options": [
      {
        "id": "bas-6-opt-1",
        "label": "الوفاة والإصابة الجسدية والمصاريف الطبية للسائق",
        "price": 30,
        "checked": false
      }
    ]
  },
  {
    "id": "bas-7",
    "compname": "المجموعة المتحدة للتأمين التعاوني",
    "logo": "/assets/photos/acig.png",
    "basePrice": 977,
    "price": 0,
    "options": [
      {
        "id": "bas-7-opt-1",
        "label": "تغطية الحوادث الشخصية للسائق ",
        "price": 0,
        "checked": true
      },
      {
        "id": "bas-7-opt-2",
        "label": "تغطية الحوادث الشخصية للركاب ",
        "price": 0,
        "checked": true
      }
    ]
  },
  {
    "id": "bas-8",
    "compname": "ليڤا للتأمين",
    "logo": "/assets/photos/liva.jpg",
    "basePrice": 800,
    "price": 0,
    "options": [
      {
        "id": "bas-8-opt-1",
        "label": "تغطية الحوادث الشخصية للسائق ",
        "price": 0,
        "checked": true
      },
      {
        "id": "bas-8-opt-2",
        "label": "تغطية الحوادث الشخصية للركاب ",
        "price": 0,
        "checked": true
      },
      {
        "id": "bas-8-opt-3",
        "label": "مساعدة على الطريق",
        "price": 0,
        "checked": true
      }
    ]
  },
  {
    "id": "bas-9",
    "compname": "الجزيره التكافل التعاوني",
    "logo": "/assets/photos/aljazira.webp",
    "basePrice": 520,
    "price": 0,
    "options": []
  },
  {
    "id": "bas-10",
    "compname": "التأمين العربي التعاوني",
    "logo": "/assets/photos/alarabia.webp",
    "basePrice": 1020,
    "price": 0,
    "options": [
      {
        "id": "bas-10-opt-1",
        "label": "تغطية الحوادث الشخصية للسائق ",
        "price": 0,
        "checked": true
      }
    ]
  },
  {
    "id": "bas-11",
    "compname": "شركة الوطنية للتأمين",
    "logo": "/assets/photos/alwataneh.png",
    "basePrice": 800,
    "price": 0,
    "options": []
  },
  {
    "id": "bas-12",
    "compname": "تكافل الراجحي",
    "logo": "/assets/photos/takafl rajhi.jpg",
    "basePrice": 1300,
    "price": 0,
    "options": [
      {
        "id": "bas-12-opt-1",
        "label": "الاخطار الطبيعية",
        "price": 100,
        "checked": false
      },
      {
        "id": "bas-12-opt-2",
        "label": "مساعدة على الطريق",
        "price": 0,
        "checked": true
      },
      {
        "id": "bas-12-opt-3",
        "label": "تغطية دول مجلس التعاون الخليجي",
        "price": 150,
        "checked": false
      },
      {
        "id": "bas-12-opt-4",
        "label": "تغطية حوادث للسائق والركاب",
        "price": 70,
        "checked": false
      }
    ]
  },
  {
    "id": "bas-13",
    "compname": "المتحدة للتامين التعاوني",
    "logo": "/assets/photos/almutahida.webp",
    "basePrice": 650,
    "price": 0,
    "options": [
      {
        "id": "bas-13-opt-1",
        "label": "مساعدة على الطريق",
        "price": 0,
        "checked": true
      },
      {
        "id": "bas-13-opt-2",
        "label": "تغطية الحوادث الشخصية للسائق ",
        "price": 0,
        "checked": true
      },
      {
        "id": "bas-13-opt-3",
        "label": "مساعدة على الطريق البلاتيني",
        "price": 150,
        "checked": false
      }
    ]
  },
  {
    "id": "bas-14",
    "compname": "شركة أمانة للتأمين التعاوني",
    "logo": "/assets/photos/amana.jpg",
    "basePrice": 705,
    "price": 0,
    "options": [
      {
        "id": "bas-14-opt-1",
        "label": "الوفاة والإصابة الجسدية والمصاريف الطبية للمؤمن له أو السائق المسمى",
        "price": 50,
        "checked": false
      }
    ]
  },
  {
    "id": "bas-15",
    "compname": "شركة اليانز للتأمين",
    "logo": "/assets/photos/Allianz.png",
    "basePrice": 1400,
    "price": 0,
    "options": [
      {
        "id": "bas-15-opt-1",
        "label": "تغطية الحوادث الشخصية للسائق فقط",
        "price": 0,
        "checked": true
      }
    ]
  },
  {
    "id": "bas-16",
    "compname": "جي.آي.جي",
    "logo": "/assets/photos/gig.png",
    "basePrice": 2000,
    "price": 0,
    "options": [
      {
        "id": "bas-16-opt-1",
        "label": "الاصابة الجسدية للغير",
        "price": 0,
        "checked": true
      },
      {
        "id": "bas-16-opt-2",
        "label": "تلف ممتلكات الغير",
        "price": 0,
        "checked": true
      },
      {
        "id": "bas-16-opt-3",
        "label": "تغطية الحوادث الشخصية للسائق ",
        "price": 0,
        "checked": true
      },
      {
        "id": "bas-16-opt-4",
        "label": "تغطية الحوادث الشخصية للركاب ",
        "price": 0,
        "checked": true
      }
    ]
  },
  {
    "id": "bas-17",
    "compname": "شركة الدرع العربي",
    "logo": "/assets/photos/aldera alarabi.webp",
    "basePrice": 800,
    "price": 0,
    "options": [
      {
        "id": "bas-17-opt-1",
        "label": "مساعدة على الطريق",
        "price": 0,
        "checked": true
      },
      {
        "id": "bas-17-opt-2",
        "label": "تغطية الحوادث الشخصية للسائق ",
        "price": 0,
        "checked": true
      },
      {
        "id": "bas-17-opt-3",
        "label": "تغطية الحوادث الشخصية للركاب ",
        "price": 0,
        "checked": true
      }
    ]
  },
  {
    "id": "bas-18",
    "compname": "شركة التحاد للتأمين",
    "logo": "/assets/photos/aletihad.png",
    "basePrice": 902,
    "price": 0,
    "options": [
      {
        "id": "bas-18-opt-1",
        "label": "تغطية الحوادث الشخصية للسائق ",
        "price": 0,
        "checked": true
      }
    ]
  },
  {
    "id": "bas-19",
    "compname": "الخليجية العامة للتأمين",
    "logo": "/assets/photos/gulf.webp",
    "basePrice": 630,
    "price": 0,
    "options": [
      {
        "id": "bas-19-opt-1",
        "label": "مساعدة على الطريق",
        "price": 0,
        "checked": true
      },
      {
        "id": "bas-19-opt-2",
        "label": "تغطية الحوادث الشخصية للسائق ",
        "price": 0,
        "checked": true
      },
      {
        "id": "bas-19-opt-3",
        "label": "تغطية الحوادث الشخصية للركاب ",
        "price": 0,
        "checked": true
      }
    ]
  }
];

export const PREM_OFFERS: InsurerOffer[] = [
  {
    "id": "prem-1",
    "compname": "بروج للتأمين التعاوني",
    "logo": "/assets/photos/buruj.png",
    "basePrice": 0.025,
    "price": 0,
    "options": [
      {
        "id": "prem-1-opt-1",
        "label": "تغطية الحوادث الشخصية للسائق والركاب",
        "price": 0,
        "checked": true
      },
      {
        "id": "prem-1-opt-2",
        "label": "تغطية الأضرار المادية للمركبة",
        "price": 200,
        "checked": false
      },
      {
        "id": "prem-1-opt-3",
        "label": "تغطية السرقة والحريق",
        "price": 180,
        "checked": false
      },
      {
        "id": "prem-1-opt-4",
        "label": "تغطية الزجاج الأمامي والخلفي",
        "price": 100,
        "checked": false
      },
      {
        "id": "prem-1-opt-5",
        "label": "خدمة السحب والإصلاح",
        "price": 80,
        "checked": false
      }
    ]
  },
  {
    "id": "prem-2",
    "compname": "سلامة للتأمين",
    "logo": "/assets/photos/salamih.webp",
    "basePrice": 0.028,
    "price": 0,
    "options": [
      {
        "id": "prem-2-opt-1",
        "label": "تغطية شاملة للحوادث",
        "price": 200,
        "checked": false
      },
      {
        "id": "prem-2-opt-2",
        "label": "تغطية الأضرار الطبيعية",
        "price": 150,
        "checked": false
      },
      {
        "id": "prem-2-opt-3",
        "label": "تغطية الإصلاح في الوكالة",
        "price": 250,
        "checked": false
      }
    ]
  },
  {
    "id": "prem-3",
    "compname": "التعاونية",
    "logo": "/assets/photos/altawneih.jpg",
    "basePrice": 0.032,
    "price": 0,
    "options": [
      {
        "id": "prem-3-opt-1",
        "label": "تغطية شاملة مع الإصلاح في الوكالة",
        "price": 300,
        "checked": false
      },
      {
        "id": "prem-3-opt-2",
        "label": "تغطية الحوادث الشخصية الشاملة",
        "price": 0,
        "checked": true
      },
      {
        "id": "prem-3-opt-3",
        "label": "تغطية الأضرار المادية والطبيعية",
        "price": 220,
        "checked": false
      },
      {
        "id": "prem-3-opt-4",
        "label": "خدمة الطوارئ على مدار الساعة",
        "price": 120,
        "checked": false
      }
    ]
  },
  {
    "id": "prem-4",
    "compname": "ميدغلف السعودية",
    "logo": "/assets/photos/medgulf.png",
    "basePrice": 0.03,
    "price": 0,
    "options": [
      {
        "id": "prem-4-opt-1",
        "label": "تغطية شاملة مع الإصلاح المميز",
        "price": 280,
        "checked": false
      },
      {
        "id": "prem-4-opt-2",
        "label": "تغطية الحوادث والسرقة",
        "price": 200,
        "checked": false
      },
      {
        "id": "prem-4-opt-3",
        "label": "تغطية الأضرار الطبيعية",
        "price": 160,
        "checked": false
      }
    ]
  },
  {
    "id": "prem-5",
    "compname": "متكاملة للتأمين",
    "logo": "/assets/photos/motakamlh.jpg",
    "basePrice": 0.035,
    "price": 0,
    "options": [
      {
        "id": "prem-5-opt-1",
        "label": "تغطية شاملة مع الإصلاح في الوكالة",
        "price": 350,
        "checked": false
      },
      {
        "id": "prem-5-opt-2",
        "label": "تغطية الحوادث الشخصية الشاملة",
        "price": 0,
        "checked": true
      },
      {
        "id": "prem-5-opt-3",
        "label": "تغطية الأضرار المادية والطبيعية",
        "price": 250,
        "checked": false
      },
      {
        "id": "prem-5-opt-4",
        "label": "تغطية السرقة والحريق الشاملة",
        "price": 200,
        "checked": false
      }
    ]
  },
  {
    "id": "prem-6",
    "compname": "المجموعة المتحدة للتأمين التعاوني",
    "logo": "/assets/photos/acig.png",
    "basePrice": 0.033,
    "price": 0,
    "options": [
      {
        "id": "prem-6-opt-1",
        "label": "تغطية شاملة مع الإصلاح المميز",
        "price": 320,
        "checked": false
      },
      {
        "id": "prem-6-opt-2",
        "label": "تغطية الحوادث الشخصية الشاملة",
        "price": 0,
        "checked": true
      },
      {
        "id": "prem-6-opt-3",
        "label": "تغطية الأضرار المادية والطبيعية",
        "price": 240,
        "checked": false
      },
      {
        "id": "prem-6-opt-4",
        "label": "خدمة الطوارئ والمساعدة",
        "price": 150,
        "checked": false
      }
    ]
  },
  {
    "id": "prem-7",
    "compname": "ليڤا للتأمين",
    "logo": "/assets/photos/liva.jpg",
    "basePrice": 0.029,
    "price": 0,
    "options": [
      {
        "id": "prem-7-opt-1",
        "label": "تغطية شاملة مع الإصلاح",
        "price": 280,
        "checked": false
      },
      {
        "id": "prem-7-opt-2",
        "label": "تغطية الحوادث الشخصية الشاملة",
        "price": 0,
        "checked": true
      },
      {
        "id": "prem-7-opt-3",
        "label": "تغطية الأضرار المادية",
        "price": 200,
        "checked": false
      },
      {
        "id": "prem-7-opt-4",
        "label": "خدمة السحب والإصلاح",
        "price": 100,
        "checked": false
      }
    ]
  },
  {
    "id": "prem-8",
    "compname": "الجزيره التكافل التعاوني",
    "logo": "/assets/photos/aljazira.webp",
    "basePrice": 0.045,
    "price": 0,
    "options": [
      {
        "id": "prem-8-opt-1",
        "label": "تغطية شاملة مع الإصلاح في الوكالة",
        "price": 400,
        "checked": false
      },
      {
        "id": "prem-8-opt-2",
        "label": "تغطية الحوادث الشخصية الشاملة",
        "price": 0,
        "checked": true
      },
      {
        "id": "prem-8-opt-3",
        "label": "تغطية الأضرار المادية والطبيعية",
        "price": 300,
        "checked": false
      },
      {
        "id": "prem-8-opt-4",
        "label": "تغطية السرقة والحريق الشاملة",
        "price": 250,
        "checked": false
      },
      {
        "id": "prem-8-opt-5",
        "label": "خدمة الطوارئ المميزة",
        "price": 200,
        "checked": false
      }
    ]
  },
  {
    "id": "prem-9",
    "compname": "التأمين العربي التعاوني",
    "logo": "/assets/photos/alarabia.webp",
    "basePrice": 0.038,
    "price": 0,
    "options": [
      {
        "id": "prem-9-opt-1",
        "label": "تغطية شاملة مع الإصلاح المميز",
        "price": 350,
        "checked": false
      },
      {
        "id": "prem-9-opt-2",
        "label": "تغطية الحوادث الشخصية الشاملة",
        "price": 0,
        "checked": true
      },
      {
        "id": "prem-9-opt-3",
        "label": "تغطية الأضرار المادية والطبيعية",
        "price": 280,
        "checked": false
      }
    ]
  },
  {
    "id": "prem-10",
    "compname": "شركة الوطنية للتأمين",
    "logo": "/assets/photos/alwataneh.png",
    "basePrice": 0.031,
    "price": 0,
    "options": [
      {
        "id": "prem-10-opt-1",
        "label": "تغطية شاملة مع الإصلاح",
        "price": 300,
        "checked": false
      },
      {
        "id": "prem-10-opt-2",
        "label": "تغطية الحوادث الشخصية",
        "price": 0,
        "checked": true
      },
      {
        "id": "prem-10-opt-3",
        "label": "تغطية الأضرار المادية",
        "price": 220,
        "checked": false
      }
    ]
  },
  {
    "id": "prem-11",
    "compname": "شركة ولاء للتأمين التعاوني",
    "logo": "/assets/photos/walaa.jpg",
    "basePrice": 0.027,
    "price": 0,
    "options": [
      {
        "id": "prem-11-opt-1",
        "label": "تغطية شاملة مع الإصلاح",
        "price": 280,
        "checked": false
      },
      {
        "id": "prem-11-opt-2",
        "label": "تغطية الحوادث الشخصية الشاملة",
        "price": 0,
        "checked": true
      },
      {
        "id": "prem-11-opt-3",
        "label": "تغطية الأضرار المادية",
        "price": 200,
        "checked": false
      },
      {
        "id": "prem-11-opt-4",
        "label": "خدمة الطوارئ",
        "price": 120,
        "checked": false
      }
    ]
  },
  {
    "id": "prem-12",
    "compname": "تكافل الراجحي",
    "logo": "/assets/photos/takafl rajhi.jpg",
    "basePrice": 0.04,
    "price": 0,
    "options": [
      {
        "id": "prem-12-opt-1",
        "label": "تغطية شاملة مع الإصلاح في الوكالة",
        "price": 380,
        "checked": false
      },
      {
        "id": "prem-12-opt-2",
        "label": "تغطية الحوادث الشخصية الشاملة",
        "price": 0,
        "checked": true
      },
      {
        "id": "prem-12-opt-3",
        "label": "تغطية الأضرار المادية والطبيعية",
        "price": 300,
        "checked": false
      },
      {
        "id": "prem-12-opt-4",
        "label": "تغطية السرقة والحريق الشاملة",
        "price": 250,
        "checked": false
      },
      {
        "id": "prem-12-opt-5",
        "label": "خدمة الطوارئ المميزة",
        "price": 180,
        "checked": false
      }
    ]
  },
  {
    "id": "prem-13",
    "compname": "المتحدة للتامين التعاوني",
    "logo": "/assets/photos/almutahida.webp",
    "basePrice": 0.026,
    "price": 0,
    "options": [
      {
        "id": "prem-13-opt-1",
        "label": "تغطية شاملة مع الإصلاح",
        "price": 260,
        "checked": false
      },
      {
        "id": "prem-13-opt-2",
        "label": "تغطية الحوادث الشخصية الشاملة",
        "price": 0,
        "checked": true
      },
      {
        "id": "prem-13-opt-3",
        "label": "تغطية الأضرار المادية",
        "price": 190,
        "checked": false
      },
      {
        "id": "prem-13-opt-4",
        "label": "خدمة الطوارئ والمساعدة",
        "price": 110,
        "checked": false
      }
    ]
  },
  {
    "id": "prem-14",
    "compname": "شركة أمانة للتأمين التعاوني",
    "logo": "/assets/photos/amana.jpg",
    "basePrice": 0.028,
    "price": 0,
    "options": [
      {
        "id": "prem-14-opt-1",
        "label": "تغطية شاملة مع الإصلاح",
        "price": 290,
        "checked": false
      },
      {
        "id": "prem-14-opt-2",
        "label": "تغطية الحوادث الشخصية الشاملة",
        "price": 0,
        "checked": true
      },
      {
        "id": "prem-14-opt-3",
        "label": "تغطية الأضرار المادية",
        "price": 210,
        "checked": false
      }
    ]
  },
  {
    "id": "prem-15",
    "compname": "شركة اليانز للتأمين",
    "logo": "/assets/photos/Allianz.png",
    "basePrice": 0.034,
    "price": 0,
    "options": [
      {
        "id": "prem-15-opt-1",
        "label": "تغطية شاملة مع الإصلاح المميز",
        "price": 330,
        "checked": false
      },
      {
        "id": "prem-15-opt-2",
        "label": "تغطية الحوادث الشخصية الشاملة",
        "price": 0,
        "checked": true
      },
      {
        "id": "prem-15-opt-3",
        "label": "تغطية الأضرار المادية والطبيعية",
        "price": 260,
        "checked": false
      }
    ]
  },
  {
    "id": "prem-16",
    "compname": "جي.آي.جي",
    "logo": "/assets/photos/gig.png",
    "basePrice": 0.029,
    "price": 0,
    "options": [
      {
        "id": "prem-16-opt-1",
        "label": "تغطية شاملة مع الإصلاح",
        "price": 280,
        "checked": false
      },
      {
        "id": "prem-16-opt-2",
        "label": "تغطية الأضرار المادية والطبيعية",
        "price": 220,
        "checked": false
      },
      {
        "id": "prem-16-opt-3",
        "label": "تغطية الحوادث الشخصية الشاملة",
        "price": 0,
        "checked": true
      },
      {
        "id": "prem-16-opt-4",
        "label": "تغطية السرقة والحريق",
        "price": 200,
        "checked": false
      },
      {
        "id": "prem-16-opt-5",
        "label": "خدمة الطوارئ",
        "price": 130,
        "checked": false
      }
    ]
  },
  {
    "id": "prem-17",
    "compname": "شركة الدرع العربي",
    "logo": "/assets/photos/aldera alarabi.webp",
    "basePrice": 0.03,
    "price": 0,
    "options": [
      {
        "id": "prem-17-opt-1",
        "label": "تغطية شاملة مع الإصلاح",
        "price": 300,
        "checked": false
      },
      {
        "id": "prem-17-opt-2",
        "label": "تغطية الحوادث الشخصية الشاملة",
        "price": 0,
        "checked": true
      },
      {
        "id": "prem-17-opt-3",
        "label": "تغطية الأضرار المادية والطبيعية",
        "price": 230,
        "checked": false
      },
      {
        "id": "prem-17-opt-4",
        "label": "خدمة الطوارئ والمساعدة",
        "price": 140,
        "checked": false
      }
    ]
  },
  {
    "id": "prem-18",
    "compname": "شركة التحاد للتأمين",
    "logo": "/assets/photos/aletihad.png",
    "basePrice": 0.025,
    "price": 0,
    "options": [
      {
        "id": "prem-18-opt-1",
        "label": "تغطية شاملة مع الإصلاح",
        "price": 250,
        "checked": false
      },
      {
        "id": "prem-18-opt-2",
        "label": "تغطية الحوادث الشخصية",
        "price": 0,
        "checked": true
      },
      {
        "id": "prem-18-opt-3",
        "label": "تغطية الأضرار المادية",
        "price": 190,
        "checked": false
      }
    ]
  },
  {
    "id": "prem-19",
    "compname": "الخليجية العامة للتأمين",
    "logo": "/assets/photos/gulf.webp",
    "basePrice": 0.026,
    "price": 0,
    "options": [
      {
        "id": "prem-19-opt-1",
        "label": "تغطية شاملة مع الإصلاح",
        "price": 260,
        "checked": false
      },
      {
        "id": "prem-19-opt-2",
        "label": "تغطية الحوادث الشخصية الشاملة",
        "price": 0,
        "checked": true
      },
      {
        "id": "prem-19-opt-3",
        "label": "تغطية الأضرار المادية والطبيعية",
        "price": 210,
        "checked": false
      },
      {
        "id": "prem-19-opt-4",
        "label": "خدمة الطوارئ",
        "price": 120,
        "checked": false
      }
    ]
  }
];

export const PLUS_OFFERS: InsurerOffer[] = [
  {
    "id": "plus-1",
    "compname": "بروج للتأمين التعاوني",
    "logo": "/assets/photos/buruj.png",
    "basePrice": 0.033,
    "price": 0,
    "options": [
      {
        "id": "plus-1-opt-1",
        "label": "إصلاح في الوكالة",
        "price": 260,
        "checked": false
      },
      {
        "id": "plus-1-opt-2",
        "label": "سيارة بديلة لمدة 7 أيام",
        "price": 160,
        "checked": false
      },
      {
        "id": "plus-1-opt-3",
        "label": "تغطية الزجاج الأمامي والخلفي",
        "price": 90,
        "checked": false
      },
      {
        "id": "plus-1-opt-4",
        "label": "مساعدة على الطريق",
        "price": 70,
        "checked": true
      }
    ]
  },
  {
    "id": "plus-2",
    "compname": "سلامة للتأمين",
    "logo": "/assets/photos/salamih.webp",
    "basePrice": 0.034,
    "price": 0,
    "options": [
      {
        "id": "plus-2-opt-1",
        "label": "إصلاح في الوكالة",
        "price": 280,
        "checked": false
      },
      {
        "id": "plus-2-opt-2",
        "label": "سيارة بديلة لمدة 10 أيام",
        "price": 190,
        "checked": false
      },
      {
        "id": "plus-2-opt-3",
        "label": "تغطية السرقة والحريق الشاملة",
        "price": 160,
        "checked": true
      }
    ]
  },
  {
    "id": "plus-3",
    "compname": "التعاونية",
    "logo": "/assets/photos/altawneih.jpg",
    "basePrice": 0.035,
    "price": 0,
    "options": [
      {
        "id": "plus-3-opt-1",
        "label": "إصلاح في الوكالة",
        "price": 300,
        "checked": false
      },
      {
        "id": "plus-3-opt-2",
        "label": "سيارة بديلة لمدة 10 أيام",
        "price": 200,
        "checked": false
      },
      {
        "id": "plus-3-opt-3",
        "label": "تغطية الأضرار الطبيعية",
        "price": 140,
        "checked": true
      },
      {
        "id": "plus-3-opt-4",
        "label": "خدمة الطوارئ على مدار الساعة",
        "price": 110,
        "checked": true
      }
    ]
  },
  {
    "id": "plus-4",
    "compname": "ميدغلف السعودية",
    "logo": "/assets/photos/medgulf.png",
    "basePrice": 0.032,
    "price": 0,
    "options": [
      {
        "id": "plus-4-opt-1",
        "label": "إصلاح في الوكالة",
        "price": 260,
        "checked": false
      },
      {
        "id": "plus-4-opt-2",
        "label": "سيارة بديلة لمدة 7 أيام",
        "price": 150,
        "checked": false
      },
      {
        "id": "plus-4-opt-3",
        "label": "تغطية الحوادث الشخصية الشاملة",
        "price": 140,
        "checked": true
      }
    ]
  },
  {
    "id": "plus-5",
    "compname": "ليڤا للتأمين",
    "logo": "/assets/photos/liva.jpg",
    "basePrice": 0.033,
    "price": 0,
    "options": [
      {
        "id": "plus-5-opt-1",
        "label": "إصلاح مميز",
        "price": 220,
        "checked": false
      },
      {
        "id": "plus-5-opt-2",
        "label": "مساعدة على الطريق البلاتيني",
        "price": 120,
        "checked": true
      },
      {
        "id": "plus-5-opt-3",
        "label": "تغطية الزجاج",
        "price": 90,
        "checked": false
      }
    ]
  }
];

/* ---------------- Health insurance data (reference health steps) ---------------- */

export const HIJRI_MONTHS = ["محرم","صفر","ربيع الأول","ربيع الثاني","جمادى الأولى","جمادى الآخرة","رجب","شعبان","رمضان","شوال","ذو القعدة","ذو الحجة"];

export const HEALTH_CLASSES: { value: HealthClass; label: string; desc: string }[] = [
  { value: "Basic", label: "الفئة Basic", desc: "أصحاب المرتبات الأقل من 5,000 ريال" },
  { value: "C", label: "الفئة C", desc: "أصحاب المرتبات الأكثر من 5,000 ريال الأقل من 15,000 ريال" },
  { value: "B", label: "الفئة B", desc: "أصحاب المرتبات الأكثر من 15,000 ريال الأقل من 30,000 ريال" },
  { value: "A", label: "الفئة A", desc: "أصحاب المرتبات الأكثر من 30,000 ريال الأقل من 50,000 ريال" },
  { value: "VIP", label: "الفئة VIP", desc: "أصحاب المرتبات الأكثر من 50,000 ريال" },
];

export const HEALTH_QUOTES: HealthQuote[] = [
  {
    id: "acig-1",
    companyName: "شركة المجموعة المتحدة للتأمين التعاوني",
    companyLogo: "/assets/photos/acig.png",
    productTitle: "التأمين الصحي للمجاميع الصغيرة والمتوسطة (منتج 1)",
    bullets: ["جميع فئات التأمين متاحة", "التأمين الطبي من أسيج للمنشآت الصغيرة والمتوسطة"],
    totalWithoutVat: 300.59,
    vatRate: 0.15,
  },
  {
    id: "buruj-1",
    companyName: "بروج للتأمين التعاوني",
    companyLogo: "/assets/photos/buruj.png",
    productTitle: "بروج للتأمين التعاوني",
    bullets: [
      "جميع مصاريف الكشف الطبي والتشخيص والعلاج والأدوية",
      "جميع مصاريف التنويم بالمستشفى بما في ذلك العمليات الجراحية",
      "الحالات النفسية الحادة والغير حادة / حالات الزهايمر",
    ],
    totalWithoutVat: 340.4,
    vatRate: 0.15,
  },
  {
    id: "alsagr-1",
    companyName: "شركة الصقر للتأمين التعاوني",
    companyLogo: "/assets/photos/alsagr.png",
    productTitle: "وثائق الشركات الصغيرة و المتوسطة",
    bullets: ["تغطية خدمات متابعة الحمل", "حد المنفعة الأقصى لكل شخص للسنة 500,000 ر.س"],
    totalWithoutVat: 271.32,
    vatRate: 0.15,
    isLimited: true,
  },
  {
    id: "tawuniya-1",
    companyName: "التعاونية",
    companyLogo: "/assets/photos/altawneih.jpg",
    productTitle: "وثائق الشركات الصغيرة و المتوسطة",
    bullets: ["شبكة واسعة النطاق", "خدمة عملاء 24/7"],
    totalWithoutVat: 289.36,
    vatRate: 0.15,
  },
];

/* ---------------- Payment / bank / NFC data ---------------- */

export const BANK_TRANSFER_DETAILS = {
  bankName: "مصرف الإنماء",
  accountName: "شركة تري الرقمية لوكالة التأمين",
  iban: "SA0380000000608010167519",
  accountNumber: "608010167519",
  swiftCode: "INMASARI",
};

export const NFC_BANKS = [
  { name: "مصرف الراجحي", logo: "/assets/bks/rajhi.png", prefix: "4588" },
  { name: "مصرف الإنماء", logo: "/assets/bks/alinma.png", prefix: "4030" },
  { name: "البنك السعودي الأول", logo: "/assets/bks/awwal.png", prefix: "4468" },
  { name: "بنك الرياض", logo: "/assets/bks/RIYADBANK.jpg", prefix: "4478" },
  { name: "بنك الجزيرة", logo: "/assets/bks/BANK_AL_JAZIRA.jpg", prefix: "4563" },
  { name: "البنك الأهلي السعودي", logo: "/assets/bks/Saudi_National_Bank_Logo.svg.png", prefix: "4061" },
];

export const CARRIERS = [
  { key: "stc", name: "STC", logo: "/assets/stc.png" },
  { key: "mobily", name: "موبايلي", logo: "/assets/mobily.png" },
] as const;

export const BOOKING_TIMES = ["09:00 ص","10:00 ص","11:00 ص","12:00 م","01:00 م","02:00 م","03:00 م","04:00 م"];

export const LOOKUP_PLATE_LETTERS = ["ا","ب","ج","د","ر","س","ص","ط","ع","ق","ك","ل","م","ن","ه","و","ي"];

/* ---------------- Phone verification nationalities (extracted from reference bundle) ---------------- */

export const NATIONALITIES: string[] = ["السعودية", "الكويت", "الإمارات العربية المتحدة", "قطر", "عُمان", "الجزائر", "البحرين", "المغرب", "مصر", "العراق", "سوريا", "لبنان", "الهند", "آيسلندا", "إثيوبيا", "أذربيجان", "أراض فرنسية جنوبية وأنتارتيكية", "أرمينيا", "أروبا", "إريتريا", "إسبانيا", "أستراليا", "إستونيا", "أفغانستان", "إقليم المحيط الهندي البريطاني", "الأرجنتين", "الأردن", "الإكوادور", "الأوروغواي", "ألبانيا", "البرازيل", "البرتغال", "البوسنة والهرسك", "الجبل الأسود", "الجزر الكاريبية الهولندية", "الدنمارك", "الرأس الأخضر", "السلفادور", "السنغال", "السودان", "السويد", "الصحراء الغربية", "الصومال", "الصين", "الغابون", "الفاتيكان", "الفلبين", "القارة القطبية الجنوبية", "الكاميرون", "ألمانيا", "المجر", "المكسيك", "المملكة المتحدة", "النرويج", "النمسا", "النيجر", "الولايات المتحدة", "اليابان", "اليمن", "اليونان", "أنتيغوا وباربودا", "أندورا", "إندونيسيا", "أنغولا", "أنغويلا", "أوزبكستان", "أوغندا", "أوكرانيا", "إيران", "أيرلندا", "إيطاليا", "بابوا غينيا الجديدة", "باراغواي", "باربادوس", "باكستان", "بالاو", "باهاماس", "برمودا", "بروناي", "بلجيكا", "بلغاريا", "بليز", "بنغلاديش", "بنما", "بنين", "بوتان", "بوتسوانا", "بورتوريكو", "بوركينا فاسو", "بورما", "بوروندي", "بولندا", "بوليفيا", "بولينزيا الفرنسية", "بيرو", "تانزانيا", "تايلاند", "تايوان", "تركمانستان", "تركيا", "ترينيداد وتوباغو", "تشاد", "تشيلي", "توغو", "توفالو", "توكيلاو", "تونس", "تونغا", "تيمور الشرقية", "جامايكا", "جبل طارق", "جرينلاند", "جزر العذراء الأمريكية", "جزر العذراء البريطانية", "جزر القمر", "جزر المالديف", "جزر الولايات المتحدة", "جزر أولاند", "جزر بيتكيرن", "جزر توركس وكايكوس", "جزر سليمان", "جزر فارو", "جزر فوكلاند", "جزر كايمان", "جزر كوك", "جزر كوكوس", "جزر مارشال", "جزر ماريانا الشمالية", "جزيرة بوفيه", "جزيرة عيد الميلاد", "جزيرة مان", "جزيرة نورفولك", "جزيرة هيرد وجزر ماكدونالد", "جمهورية أفريقيا الوسطى", "جمهورية التشيك", "جمهورية الدومينيكان", "جمهورية الكونغو", "جمهورية الكونغو الديمقراطية", "جنوب أفريقيا", "جنوب السودان", "جورجيا", "جورجيا الجنوبية وجزر ساندويتش الجنوبية", "جيبوتي", "جيرزي", "دومينيكا", "رواندا", "روسيا", "روسيا البيضاء", "رومانيا", "زامبيا", "زيمبابوي", "ساحل العاج", "ساموا", "ساموا الأمريكية", "سان بارتيلمي", "سان بيير وميكلون", "سان مارينو", "سانت فينسنت والغرينادين", "سانت كيتس ونيفيس", "سانت لوسيا", "سانت مارتن (الجزء الفرنسي)", "سانت مارتن (الجزء الهولندي)", "سانت هيلينا وأسينشين وتريستان دا كونا", "ساو تومي وبرينسيب", "سريلانكا", "سفالبارد ويان ماين", "سلوفاكيا", "سلوفينيا", "سنغافورة", "سوازيلاند", "سورينام", "سويسرا", "سيراليون", "سيشل", "صربيا", "طاجيكستان", "عمان", "غامبيا", "غانا", "غرينادا", "غواتيمالا", "غوادلوب", "غوام", "غويانا الفرنسية", "غيانا", "غيرنزي", "غينيا", "غينيا الاستوائية", "غينيا بيساو", "فانواتو", "فرنسا", "فلسطين", "فنزويلا", "فنلندا", "فيتنام", "فيجي", "قبرص", "قيرغيزستان", "كازاخستان", "كاليدونيا الجديدة", "كرواتيا", "كمبوديا", "كندا", "كوبا", "كوراساو", "كوريا الجنوبية", "كوريا الشمالية", "كوستاريكا", "كوسوفو", "كولومبيا", "كيريباتي", "كينيا", "لا ريونيون", "لاتفيا", "لاوس", "لوكسمبورغ", "ليبيا", "ليبيريا", "ليتوانيا", "ليختنشتاين", "ليسوتو", "مارتينيك", "ماكاو", "مالاوي", "مالطا", "مالي", "ماليزيا", "مايوت", "مدغشقر", "مقدونيا الشمالية", "منغوليا", "موريتانيا", "موريشيوس", "موزمبيق", "مولدوفا", "موناكو", "مونتسرات", "ناميبيا", "ناورو", "نيبال", "نيجيريا", "نيكاراغوا", "نيوزيلندا", "نييوي", "هايتي", "هندوراس", "هولندا", "هونغ كونغ", "والس وفوتونا", "ولايات ميكرونيسيا المتحدة"];
