import { pick } from './utils.js';
import { DEVA_RE, graphemes } from './text.js';

// ===================== 3. Мови інтерфейсу Instagram у кадрі =====================
// Рядки, які показує офіційний застосунок Instagram (iOS) різними мовами.
// s — написи, time — компактний час у шапці сторіз ({n} — число), num — формат лічильників.
// Коментарі для бульбашок — у COMMENT_BANK.
export const LOCALES = {
  en: {
    name: 'English', dir: 'ltr',
    s: {
      reels: 'Reels', friends: 'Friends', likes: 'Likes', follow: 'Follow', notInterested: 'Not interested', interested: 'Interested',
      seeMore: 'See more', originalAudio: 'Original audio', sendMessage: 'Send message', typeSomething: 'Type something...',
      askQuestion: 'Ask me a question', answerPrompt: 'waiting for the bus... ask me questions!', answer: 'omg love your haircut! what made you do it?', textSticker: 'HELLO',
    },
    time: { s: '{n}s', m: '{n}m', h: '{n}h', d: '{n}d', w: '{n}w', y: '{n}y' },
    num: { intl: 'en-US', k: '{n}K', m: '{n}M', b: '{n}B' },
  },
  uk: {
    name: 'Українська', dir: 'ltr',
    s: {
      reels: 'Reels', friends: 'Друзі', likes: 'Вподобання', follow: 'Стежити', notInterested: 'Не цікаво', interested: 'Цікаво',
      seeMore: 'Показати більше', originalAudio: 'Оригінальне аудіо', sendMessage: 'Надіслати повідомлення', typeSomething: 'Напишіть щось…',
      askQuestion: 'Поставте мені запитання', answerPrompt: 'Як минає твій день?', answer: 'Чудово, дякую!', textSticker: 'ПРИВІТ',
    },
    time: { s: '{n} с', m: '{n} хв', h: '{n} год', d: '{n} д', w: '{n} тиж.', y: '{n} р.' },
    num: { intl: 'uk-UA', k: '{n} тис.', m: '{n} млн', b: '{n} млрд' },
  },
  ru: {
    name: 'Русский', dir: 'ltr',
    s: {
      reels: 'Reels', friends: 'Друзья', likes: 'Нравится', follow: 'Подписаться', notInterested: 'Не интересует', interested: 'Интересно',
      seeMore: 'Показать больше', originalAudio: 'Оригинальный аудиофайл', sendMessage: 'Отправить сообщение', typeSomething: 'Напишите что-нибудь...',
      askQuestion: 'Задайте мне вопрос', answerPrompt: 'Что посоветуешь посмотреть вечером?', answer: 'Что-нибудь лёгкое и смешное 😄', textSticker: 'ПРИВЕТ',
    },
    time: { s: '{n} с', m: '{n} мин', h: '{n} ч', d: '{n} дн.', w: '{n} нед.', y: '{n} г.' },
    num: { intl: 'ru-RU', k: '{n} тыс.', m: '{n} млн', b: '{n} млрд' },
  },
  es: {
    name: 'Español', dir: 'ltr',
    s: {
      reels: 'Reels', friends: 'Amigos', likes: 'Me gusta', follow: 'Seguir', notInterested: 'No me interesa', interested: 'Me interesa',
      seeMore: 'Ver más', originalAudio: 'Audio original', sendMessage: 'Enviar mensaje', typeSomething: 'Escribe algo...',
      askQuestion: 'Hazme una pregunta', answerPrompt: '¿Cuál es tu lugar favorito?', answer: '¡La playa, sin duda!', textSticker: 'HOLA',
    },
    time: { s: '{n} s', m: '{n} min', h: '{n} h', d: '{n} d', w: '{n} sem', y: '{n} a' },
    // Meta групує й чотиризначні числа: «1.740»
    num: { intl: 'es-ES', group: 'always', k: '{n} mil', m: '{n} M', b: '{n} mil M' },
  },
  hi: {
    name: 'हिन्दी', dir: 'ltr',
    s: {
      reels: 'रील्स', friends: 'मित्र', likes: 'लाइक', follow: 'फ़ॉलो करें', notInterested: 'दिलचस्पी नहीं है', interested: 'दिलचस्पी है',
      seeMore: 'और देखें', originalAudio: 'मूल ऑडियो', sendMessage: 'मैसेज भेजें', typeSomething: 'कुछ टाइप करें...',
      askQuestion: 'मुझसे कोई सवाल पूछें', answerPrompt: 'आज का प्लान क्या है?', answer: 'दोस्तों के साथ चाय और गपशप', textSticker: 'नमस्ते',
    },
    time: { s: '{n} से॰', m: '{n} मि॰', h: '{n} घं॰', d: '{n} दिन', w: '{n} सप्ताह', y: '{n} वर्ष' },
    // Гінді рахує в лаках і крорах: 123 456 → «1.2 लाख», 12 345 678 → «1.2 करोड़»
    num: { intl: 'hi-IN-u-nu-latn', scheme: 'indian', k: '{n} हज़ार', lakh: '{n} लाख', crore: '{n} करोड़' },
  },
  ar: {
    name: 'العربية', dir: 'rtl',
    s: {
      reels: 'ريلز', friends: 'الأصدقاء', likes: 'الإعجابات', follow: 'متابعة', notInterested: 'غير مهتم', interested: 'مهتم',
      seeMore: 'عرض المزيد', originalAudio: 'الصوت الأصلي', sendMessage: 'إرسال رسالة', typeSomething: 'اكتب شيئًا...',
      askQuestion: 'اسألني سؤالًا', answerPrompt: 'ما خطتك لنهاية الأسبوع؟', answer: 'بحر وقهوة وراحة بال', textSticker: 'مرحبًا',
    },
    time: { s: '{n} ث', m: '{n} د', h: '{n} س', d: '{n} ي', w: '{n} أ', y: '{n} سنة' },
    // Instagram арабською показує східноарабські цифри (٠–٩) і роздільники ٫ ٬
    num: { intl: 'ar-EG-u-nu-arab', k: '{n} ألف', m: '{n} مليون', b: '{n} مليار' },
  },
};

const LOCALE_ORDER = ['en', 'uk', 'ru', 'es', 'hi', 'ar'];
export function loc(code) { return Object.hasOwn(LOCALES, code) ? LOCALES[code] : LOCALES.en; }
const nfCache = new Map();
function nf(intl, frac, group) {
  const key = intl + '|' + frac + '|' + (group || '');
  let f = nfCache.get(key);
  if (!f) {
    const o = { maximumFractionDigits: frac, minimumFractionDigits: 0 };
    if (group) o.useGrouping = group;
    try { f = new Intl.NumberFormat(intl, o); }
    catch (_) { f = new Intl.NumberFormat('en-US', { maximumFractionDigits: frac }); }
    nfCache.set(key, f);
  }
  return f;
}
/**
 * Лічильники як в Instagram (7.1): до 10 000 — повністю; 10–99,9 тис. — один знак після коми;
 * 100–999 тис. — ціле; від мільйона — 1,2 млн / 12 млн. Instagram відкидає, а не округлює.
 * Роздільники, цифри й суфікси беруться з таблиці мови.
 */
export function formatCount(n, code = 'en') {
  const N = loc(code).num;
  n = Math.max(0, Math.floor(Number(n) || 0));
  const f0 = nf(N.intl, 0, N.group), f1 = nf(N.intl, 1, N.group);
  const p = (pat, v) => pat.replace('{n}', v);
  if (n < 1e4) return f0.format(n);
  if (N.scheme === 'indian') {
    // हज़ार / लाख / करोड़
    if (n < 1e5) return p(N.k, f1.format(Math.floor(n / 100) / 10));
    if (n < 1e6) return p(N.lakh, f1.format(Math.floor(n / 1e4) / 10));
    if (n < 1e7) return p(N.lakh, f0.format(Math.floor(n / 1e5)));
    if (n < 1e8) return p(N.crore, f1.format(Math.floor(n / 1e6) / 10));
    return p(N.crore, f0.format(Math.floor(n / 1e7)));
  }
  if (n < 1e5) return p(N.k, f1.format(Math.floor(n / 100) / 10));
  if (n < 1e6) return p(N.k, f0.format(Math.floor(n / 1e3)));
  if (n < 1e7) return p(N.m, f1.format(Math.floor(n / 1e5) / 10));
  if (n < 1e9) return p(N.m, f0.format(Math.floor(n / 1e6)));
  return p(N.b, f1.format(Math.floor(n / 1e8) / 10));
}
/** Час публікації в шапці сторіз: «9h», «9 год», «٩ س» … */
export function formatAgo(value, unit, code = 'en') {
  const L = loc(code);
  const v = Math.max(0, Math.floor(Number(value) || 0));
  return (L.time[unit] || L.time.h).replace('{n}', nf(L.num.intl, 0).format(v));
}
// Банк коментарів для бульбашок сторіз, окремо для кожної мови відео.
// joy — радість і захват (основна частина), wow — бурхливе здивування, doubt — сумнів,
// share — прохання поділитися (місце, пісня, рецепт…). Емодзі й «недоліки» додає randomComment().
const COMMENT_BANK = {
  en: {
    joy: ["love this so much", "this made my day", "obsessed", "so beautiful", "yesss queen", "the vibes are immaculate",
      "absolutely stunning", "this is everything", "so happy for you", "living for this", "perfection", "you look amazing",
      "best thing I've seen today", "can't stop smiling", "love love love", "goals honestly", "so cute I can't",
      "this is so wholesome", "iconic", "pure happiness", "what a vibe", "my favorite story today", "literally glowing",
      "so proud of you", "major mood", "this energy tho", "beautiful shot", "ugh I love it", "heart = full", "never gets old",
      "such good vibes", "ok this is adorable", "the colors!!", "love your style", "chef's kiss", "this is art",
      "you never miss", "smiling like an idiot rn", "so dreamy", "gorgeous", "goosebumps honestly", "this is the cutest thing",
      "omg I love you", "I needed this today", "10/10 no notes"],
    wow: ["WAIT WHAT", "no way this is real", "HOW did you do that", "I'm screaming", "omg omg omg", "are you kidding me",
      "I did NOT expect that", "my jaw is on the floor", "insane!!", "stop it right now", "whaaat", "this can't be real",
      "I literally gasped", "bro what", "SHUT UP"],
    doubt: ["is this edited?", "wait is this real or AI", "hmm not sure about this one", "ok but how tho", "that can't be legit",
      "am I the only one confused?", "idk about this", "is this a filter?", "why does this look fake lol", "really?"],
    share: ["where is this place?", "send me the location pls", "what's the song?", "please share the recipe", "drop the link!",
      "which camera do you use?", "tag me next time", "share your preset pls", "where did you get that outfit?",
      "tell me everything", "DM me the details", "can you post more of this?", "need the name of this place",
      "what app did you edit this with?"],
  },
  uk: {
    joy: ["обожнюю це", "неймовірно красиво", "це просто вогонь", "ти найкраща", "настрій на весь день", "як же гарно",
      "я в захваті", "це шедевр", "мурахи по шкірі", "ну це любов", "просто космос", "яка ж краса", "серденько тане",
      "атмосферно до неможливості", "дуже-дуже круто", "тепло на душі від цього", "ти неймовірна", "найкраща сторіз дня",
      "посміхаюсь як дурна", "це щастя", "хочу туди", "настрій супер", "красуня", "ідеально", "дивлюсь уже вдесяте",
      "ну це база", "клас!", "топчик", "шикарно", "це так мило", "зберегла собі", "радію за тебе", "вайб топ",
      "обіймаю тебе", "ти світишся", "круто-круто-круто", "це щось неймовірне", "дуже стильно", "аж настрій піднявся",
      "найкращий кадр", "лайк не глядячи", "яка ти гарна", "це любов з першого погляду", "просто вау", "ніжність"],
    wow: ["ЩО?!", "ну ні, не може бути", "ЯК ти це зробила?", "я в шоці", "оце так!", "та ладно!", "не вірю своїм очам",
      "щелепа на підлозі", "АААААА", "ти серйозно?!", "божевілля", "я кричу", "вау просто вау", "оце поворот", "ого-го"],
    doubt: ["це фотошоп?", "стоп, це реально?", "щось я не впевнена", "хм, а як це?", "це фільтр чи ні?",
      "не вірю, що це без монтажу", "щось тут не так", "а це точно ти?", "я одна нічого не зрозуміла?", "виглядає як ШІ"],
    share: ["де це?", "скинь локацію", "що за пісня?", "поділись рецептом, будь ласка", "скинь посилання!", "на що знімаєш?",
      "наступного разу клич мене", "поділись пресетом", "де купила таку сукню?", "розкажи все в особисті",
      "хочу більше такого контенту", "як називається це місце?", "в якій програмі монтуєш?", "напиши, будь ласка, деталі"],
  },
  ru: {
    joy: ["обожаю это", "невероятно красиво", "это просто огонь", "ты лучшая", "настроение на весь день", "как же красиво",
      "я в восторге", "это шедевр", "мурашки", "ну это любовь", "просто космос", "какая красота", "сердечко тает",
      "атмосферно", "очень-очень круто", "тепло на душе", "ты невероятная", "лучшая сторис дня", "улыбаюсь как дурочка",
      "это счастье", "хочу туда", "кайф", "красотка", "идеально", "пересмотрела раз десять", "ну это база", "класс!", "топ",
      "шикарно", "это так мило", "сохранила себе", "радуюсь за тебя", "вайб топ", "обнимаю", "ты светишься",
      "круто-круто-круто", "нереально круто", "очень стильно", "аж настроение поднялось", "лучший кадр", "жиза",
      "лайк не глядя", "какая ты красивая", "любовь с первого взгляда", "просто вау"],
    wow: ["ЧТО?!", "не может быть", "КАК ты это сделала?", "я в шоке", "вот это да!", "да ладно!", "не верю своим глазам",
      "челюсть на полу", "АААААА", "ты серьёзно?!", "безумие", "я ору", "вау просто вау", "вот это поворот", "офигеть"],
    doubt: ["это фотошоп?", "стоп, это реально?", "что-то я не уверена", "хм, а как это?", "это фильтр?",
      "не верю, что без монтажа", "что-то тут не так", "а это точно ты?", "я одна ничего не поняла?", "выглядит как нейросеть"],
    share: ["где это?", "скинь локацию", "что за песня?", "поделись рецептом, пожалуйста", "скинь ссылку!", "на что снимаешь?",
      "в следующий раз зови меня", "поделись пресетом", "где купила такое платье?", "расскажи всё в личке",
      "хочу больше такого", "как называется это место?", "в какой программе монтируешь?", "напиши подробности плиз"],
  },
  es: {
    joy: ["me encanta", "qué bonito", "esto es arte", "me alegraste el día", "brutal", "qué maravilla", "te amo", "qué guapa",
      "precioso", "está increíble", "lo amé", "vibras 10/10", "qué belleza", "me derrito", "lo más lindo que vi hoy",
      "qué felicidad", "sonriendo como tonta", "perfecto", "qué envidia sana", "te quedó genial", "estás divina",
      "esto me da paz", "top", "qué nivel", "buenísimo", "me muero de amor", "qué ternura", "mi story favorita",
      "eres lo más", "qué arte tienes", "me hiciste el día", "goals total", "qué lindo momento", "estoy enamorada de esto",
      "impresionante", "qué rico se ve", "eres un sol", "qué buena onda", "hermoso", "qué estilo", "lo necesitaba",
      "orgullosa de ti", "qué cosa más linda", "amo todo", "uff qué bonito"],
    wow: ["¿¡QUÉ!?", "no puede ser", "¿CÓMO hiciste eso?", "estoy en shock", "no me lo esperaba", "¿es en serio?",
      "me quedé con la boca abierta", "AAAAA", "qué locura", "no lo puedo creer", "me muero", "flipando", "whaaat",
      "ni en mis sueños", "pero qué es esto"],
    doubt: ["¿esto es editado?", "¿es real o IA?", "mmm no sé", "pero ¿cómo?", "¿es un filtro?", "no me lo creo",
      "algo no cuadra", "¿seguro que eres tú?", "¿soy la única que no entendió?", "parece falso jaja"],
    share: ["¿dónde es esto?", "pásame la ubicación", "¿cómo se llama la canción?", "comparte la receta porfa", "¡pasa el link!",
      "¿con qué cámara grabas?", "la próxima me invitas", "comparte el preset", "¿dónde compraste ese vestido?",
      "cuéntamelo todo por DM", "sube más de esto", "¿cómo se llama el lugar?", "¿con qué app editas?", "mándame los detalles"],
  },
  hi: {
    joy: ["बहुत सुंदर", "दिल खुश हो गया", "क्या बात है", "एकदम मस्त", "कमाल कर दिया", "मज़ा आ गया", "लाजवाब", "बहुत प्यारा",
      "शानदार", "एक नंबर", "सच में बहुत अच्छा", "मन खुश हो गया", "बहुत बढ़िया", "वाह क्या नज़ारा है", "तुम कमाल हो",
      "आज की सबसे अच्छी स्टोरी", "देखकर मुस्कान आ गई", "बिल्कुल परफेक्ट", "बहुत खूबसूरत", "ये तो जादू है", "कितना प्यारा",
      "सुपर", "दिल जीत लिया", "गज़ब", "बहुत क्यूट", "हमेशा की तरह बेहतरीन", "बहुत गर्व है तुम पर", "Kya baat hai",
      "Mast hai yaar", "Ekdum jhakaas", "Bahut badhiya", "Kitna cute", "Dil khush ho gaya", "Superb yaar", "Too good bhai",
      "Ek number", "Bahut sundar", "Lovely", "Waah", "Mazaa aa gaya", "Bohot pyaara", "Kamaal hai", "Op bhai", "Jhakaas",
      "Love it yaar"],
    wow: ["क्या?!", "ये कैसे हुआ?", "यकीन नहीं हो रहा", "मैं तो हैरान हूँ", "अरे वाह!", "सच में?!", "होश उड़ गए", "OMG",
      "Kya?!", "Ye kaise kiya?", "Pagal kar diya", "Unbelievable yaar", "Mind blown", "Arre baap re", "Bhai ye kya tha"],
    doubt: ["ये एडिटेड है क्या?", "ये सच है या AI?", "हम्म पता नहीं", "पर ये कैसे?", "ये फ़िल्टर है?", "यकीन नहीं होता",
      "कुछ गड़बड़ है", "Ye real hai kya?", "Edited lag raha hai", "Sach mein?"],
    share: ["ये कहाँ है?", "लोकेशन भेजो", "ये कौन सा गाना है?", "रेसिपी शेयर करो प्लीज़", "लिंक भेजो!", "कौन सा कैमरा है?",
      "अगली बार मुझे भी ले चलना", "प्रीसेट शेयर करो", "ये ड्रेस कहाँ से ली?", "DM में सब बताओ", "ऐसा और पोस्ट करो",
      "Location bhejo", "Song ka naam?", "Recipe share karo pls"],
  },
  ar: {
    joy: ["يا سلام", "رووعة", "تجنن والله", "ما شاء الله", "حلو مرة", "قمر", "أحلى ستوري اليوم", "عسل", "إبداع", "تحفة",
      "شو هالجمال", "يا حلاوة", "جميل جدًا", "فرحتني", "روعة روعة", "الله على الجمال", "منور", "حبيته كثير", "خيال",
      "جامد أوي", "حبيت الأجواء", "يجنن", "بالتوفيق دايمًا", "أنتِ رائعة", "قلبي ذاب", "من أجمل ما شفت", "ابتسمت من قلبي",
      "كمية جمال", "مبدعة كالعادة", "فخورة فيك", "تبارك الله", "ولا أروع", "حلو كتير", "أسطورة", "يا عيني", "كيوت مرة",
      "الله يسعدك", "أحلى شي", "نورتي", "جمال مو طبيعي", "تهبل", "ذوق رفيع", "حبيييت", "أحسن ستوري", "دمك خفيف"],
    wow: ["إيش هذا؟!", "مستحيل", "كيف سويتها؟!", "أنا مصدومة", "يا الله!", "جد؟!", "ما توقعت أبدًا", "فمي مفتوح",
      "لا لا لا", "جنون", "صدق؟", "واااو", "شي ما يتصدق", "يا نهار أبيض", "صدمة"],
    doubt: ["هذا معدل؟", "حقيقي ولا ذكاء اصطناعي؟", "مش متأكدة", "بس كيف؟", "هذا فلتر؟", "ما صدقت", "في شي غلط",
      "متأكد إنه أنت؟", "أنا الوحيدة اللي ما فهمت؟", "شكله مركب"],
    share: ["وين هذا المكان؟", "أرسلي الموقع", "شو اسم الأغنية؟", "شاركينا الوصفة", "حط الرابط!", "بأي كاميرا تصور؟",
      "المرة الجاية خذني معك", "شارك الفلتر", "من وين الفستان؟", "احكيلي كل شي بالخاص", "نزل أكثر من هيك",
      "شو اسم المكان؟", "بأي برنامج تعدل؟", "ابعتلي التفاصيل"],
  },
};
// Емодзі за настроєм коментаря
const CMT_EMOJI = {
  joy: ['😍', '🥰', '❤️', '🔥', '✨', '💖', '😊', '🙌', '👏', '💯', '🥹', '💛', '😘', '🤍', '🌸'],
  wow: ['😱', '🤯', '😳', '😮', '🔥', '‼️', '😲', '🙀', '💥'],
  doubt: ['🤔', '🧐', '😅', '🤨', '👀', '😬'],
  share: ['🙏', '👀', '📍', '🎶', '😍', '🥺', '💌'],
};
const CMT_CATS = [['joy', 0.6], ['wow', 0.17], ['doubt', 0.1], ['share', 0.13]];
const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const isLetter = (g) => /\p{L}/u.test(g);
/** Опечатка: переставлені сусідні літери, пропущена або подвоєна літера (по графемах — безпечно для деванагарі) */
function addTypo(text) {
  const g = graphemes(text);
  const idx = g.map((ch, i) => (i > 0 && isLetter(ch) && isLetter(g[i - 1]) ? i : -1)).filter((i) => i > 0);
  if (idx.length < 2) return text;
  const i = pick(idx), r = Math.random();
  if (r < 0.45) [g[i - 1], g[i]] = [g[i], g[i - 1]];
  else if (r < 0.75) g.splice(i, 1);
  else g.splice(i, 0, g[i]);
  return g.join('');
}
/** Повтор символів: розтягнута літера («wowww», «رووووعة») або знаки «!!!!», «???», «))))» */
function addRepeat(text, code) {
  const g = graphemes(text);
  // арабською зазвичай тягнуть голосні (ا و ي): «رووووعة», «حلوووو»; деванагарі не тягнемо
  const letters = g.map((ch, i) => (isLetter(ch) && !DEVA_RE.test(ch) && (code !== 'ar' || /[اوي]/.test(ch)) ? i : -1)).filter((i) => i >= 0);
  if (letters.length && Math.random() < 0.6) {
    // частіше тягнуть останню літеру слова
    const ends = letters.filter((i) => !isLetter(g[i + 1] || ' '));
    const inner = letters.filter((i) => i > 0 && isLetter(g[i - 1]));   // не перша літера слова
    const i = Math.random() < 0.7 && ends.length ? pick(ends) : inner.length ? pick(inner) : pick(letters);
    g.splice(i, 1, g[i].repeat(randInt(3, 6)));
    return g.join('');
  }
  const t = text.replace(/[!?¡¿؟।.)]+$/u, '');
  const tail = /[?؟]$/.test(text) ? (code === 'ar' ? '؟' : '?') : (code === 'uk' || code === 'ru') && Math.random() < 0.5 ? ')' : '!';
  return t + tail.repeat(randInt(3, 7));
}
/** Хаотичні емодзі: кілька штук у випадкових місцях, іноді пачкою */
function addEmojiChaos(text, cat) {
  const words = text.split(' ');
  const pool = [...CMT_EMOJI[cat], ...CMT_EMOJI.joy, '😂', '🤣', '💀', '🙈', '🫶'];
  for (let n = randInt(2, 4); n > 0; n--) {
    const e = pick(pool).repeat(Math.random() < 0.3 ? randInt(2, 4) : 1);
    const at = randInt(0, words.length - 1);
    const r = Math.random();
    // окремим «словом» або приклеєним до слова без пробілу
    if (r < 0.5) words.splice(randInt(0, words.length), 0, e);
    else if (r < 0.75) words[at] = e + words[at];
    else words[at] += e;
  }
  return words.join(' ').replace(/\s+/g, ' ').trim();
}
/**
 * Випадковий коментар мовою відео. Переважно радість; також бурхливе здивування, сумнів,
 * прохання поділитися. Приблизно третина — «з недоліками»: опечатки, повтори символів, хаотичні емодзі.
 */
export function randomComment(code = 'en') {
  const bank = COMMENT_BANK[Object.hasOwn(COMMENT_BANK, code) ? code : 'en'];
  // зрідка — лише емодзі
  if (Math.random() < 0.07) return pick(CMT_EMOJI.joy).repeat(randInt(1, 4));
  let r = Math.random(), cat = 'joy';
  for (const [k, w] of CMT_CATS) { if (r < w) { cat = k; break; } r -= w; }
  let text = pick(bank[cat]);
  if (Math.random() < 0.35) {
    // недоліки: один або два з трьох
    const flaws = [addTypo, (x) => addRepeat(x, code), (x) => addEmojiChaos(x, cat)].sort(() => Math.random() - 0.5).slice(0, Math.random() < 0.3 ? 2 : 1);
    for (const f of flaws) text = f(text);
  } else if (Math.random() < 0.55) {
    const e = pick(CMT_EMOJI[cat]);
    text += ' ' + (Math.random() < 0.3 ? e.repeat(randInt(2, 3)) : e + (Math.random() < 0.3 ? pick(CMT_EMOJI[cat]) : ''));
  }
  return text;
}
// '' = «Оригінальне аудіо» мовою кадру (рядок береться з LOCALES)
export const RANDOM_TRACKS = [
  '', 'Lofi Beats · Chill Study', 'Summer Vibes · Sunset Drive', 'Night Walk · Slowed + Reverb',
  'Acoustic Morning · Coffee Break', 'Synthwave · Neon Drive', 'Piano Rain · Calm Mind', 'Trending Sound · Remix',
];

