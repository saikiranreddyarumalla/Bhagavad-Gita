import type { ChapterMeta, CuratedTopic, UiMode, VoiceGender } from './types';

declare const __GITA_CACHE_NAME__: string;
export const CACHE_NAME = typeof __GITA_CACHE_NAME__ === 'string' ? __GITA_CACHE_NAME__ : 'gita-pwa-v15';

export const MODES: Record<UiMode, { ui: 'en' | 'te'; script: 'te' | 'en'; pill: string }> = {
  'en-te': { ui: 'en', script: 'te', pill: 'EN + తెలుగు' },
  'te-te': { ui: 'te', script: 'te', pill: 'తెలుగు' },
  'en-en': { ui: 'en', script: 'en', pill: 'English' },
};

export const COMPANIONS: ChapterMeta[] = [
  {
    n: 0,
    slug: 'dhyana',
    file: 'Dhyana Shlokas.html',
    audio: './audio/dhyana.mp3',
    verses: 14,
    kindEn: 'Opening Invocation',
    kindTe: 'ప్రారంభ ధ్యానం',
    enTitle: 'Dhyana Shlokas',
    enSub: 'Meditation on the Bhagavad Gita',
    teTitle: 'గీతా ధ్యాన శ్లోకాలు',
    teSub: 'శ్రీ భగవద్గీతా ధ్యాన పఠనం',
    countEn: '14 prayers',
    countTe: '14 శ్లోకాలు',
    durEn: '6m 26s',
    durTe: '6 నిమి 26 సె',
  },
  {
    n: 19,
    slug: 'mahatmyam',
    file: 'Gita Mahatmyam.html',
    audio: './audio/mahatmyam.mp3',
    verses: 28,
    kindEn: 'Closing Recitation',
    kindTe: 'ముగింపు పఠనం',
    enTitle: 'Gita Mahatmyam',
    enSub: 'Arati, Gitasaram & The glory of the Gita',
    teTitle: 'గీతా మాహాత్మ్యము',
    teSub: 'గీత హారతి, గీతాసారం & గీతా మాహాత్మ్యం',
    countEn: '28 verses',
    countTe: '28 శ్లోకాలు',
    durEn: '7m 33s',
    durTe: '7 నిమి 33 సె',
  },
];

export const CHAPTERS: ChapterMeta[] = [
  { n: 1, slug: 'ch01', file: 'Bhagavad Gita Chapter 1.html', audio: './audio/ch01.mp3', verses: 47, durEn: '~11 min', durTe: '~11 నిమి', enTitle: 'Arjuna Vishada Yoga', enSub: 'Arjuna’s sorrow at Kurukshetra', teTitle: 'అర్జున విషాద యోగము', teSub: 'కురుక్షేత్రంలో అర్జునుని విషాదము' },
  { n: 2, slug: 'ch02', file: 'Bhagavad Gita Chapter 2.html', audio: './audio/ch02.mp3', verses: 72, durEn: '16m 31s', durTe: '16 నిమి 31 సె', enTitle: 'Sankhya Yoga', enSub: 'The yoga of transcendental knowledge', teTitle: 'సాంఖ్య యోగము', teSub: 'ఆత్మజ్ఞాన మరియు కర్మ సిద్ధాంతం' },
  { n: 3, slug: 'ch03', file: 'Bhagavad Gita Chapter 3.html', audio: './audio/ch03.mp3', verses: 43, durEn: '9m 59s', durTe: '9 నిమి 59 సె', enTitle: 'Karma Yoga', enSub: 'The yoga of selfless action', teTitle: 'కర్మ యోగము', teSub: 'నిష్కామ కర్మాచరణ యోగం' },
  { n: 4, slug: 'ch04', file: 'Bhagavad Gita Chapter 4.html', audio: './audio/ch04.mp3', verses: 42, durEn: '9m 38s', durTe: '9 నిమి 38 సె', enTitle: 'Jnana Karma Sannyasa Yoga', enSub: 'Wisdom in action and renunciation', teTitle: 'జ్ఞానకర్మసన్యాస యోగము', teSub: 'దివ్య జ్ఞానం మరియు కర్మ త్యాగం' },
  { n: 5, slug: 'ch05', file: 'Bhagavad Gita Chapter 5.html', audio: './audio/ch05.mp3', verses: 29, durEn: '6m 51s', durTe: '6 నిమి 51 సె', enTitle: 'Karma Sannyasa Yoga', enSub: 'True renunciation through action', teTitle: 'కర్మసన్యాస యోగము', teSub: 'నిస్వార్థ కర్మ మరియు సన్యాస సామరస్యం' },
  { n: 6, slug: 'ch06', file: 'Bhagavad Gita Chapter 6.html', audio: './audio/ch06.mp3', verses: 47, durEn: '10m 39s', durTe: '10 నిమి 39 సె', enTitle: 'Dhyana Yoga', enSub: 'The yoga of meditation & balance', teTitle: 'ఆత్మసంయమ (ధ్యాన) యోగము', teSub: 'మనోనిగ్రహం మరియు ధ్యాన అభ్యాసం' },
  { n: 7, slug: 'ch07', file: 'Bhagavad Gita Chapter 7.html', audio: './audio/ch07.mp3', verses: 30, durEn: '7m 38s', durTe: '7 నిమి 38 సె', enTitle: 'Jnana Vijnana Yoga', enSub: 'Knowledge and direct realization', teTitle: 'జ్ఞానవిజ్ఞాన యోగము', teSub: 'పరమాత్మ తత్త్వ జ్ఞానం మరియు విజ్ఞానం' },
  { n: 8, slug: 'ch08', file: 'Bhagavad Gita Chapter 8.html', audio: './audio/ch08.mp3', verses: 28, durEn: '7m 24s', durTe: '7 నిమి 24 సె', enTitle: 'Akshara Brahma Yoga', enSub: 'The imperishable Supreme Brahman', teTitle: 'అక్షరపరబ్రహ్మ యోగము', teSub: 'నాశరహిత పరబ్రహ్మ స్వరూపం' },
  { n: 9, slug: 'ch09', file: 'Bhagavad Gita Chapter 9.html', audio: './audio/ch09.mp3', verses: 34, durEn: '9m 03s', durTe: '9 నిమి 03 సె', enTitle: 'Raja Vidya Raja Guhya Yoga', enSub: 'Royal wisdom and the sovereign secret', teTitle: 'రాజవిద్యారాజగుహ్య యోగము', teSub: 'పరమ పవిత్రమైన రాజవిద్య రహస్యం' },
  { n: 10, slug: 'ch10', file: 'Bhagavad Gita Chapter 10.html', audio: './audio/ch10.mp3', verses: 42, durEn: '11m 13s', durTe: '11 నిమి 13 సె', enTitle: 'Vibhuti Yoga', enSub: 'Divine glories and manifestations', teTitle: 'విభూతి యోగము', teSub: 'భగవంతుని దివ్య విభూతుల వర్ణన' },
  { n: 11, slug: 'ch11', file: 'Bhagavad Gita Chapter 11.html', audio: './audio/ch11.mp3', verses: 55, durEn: '16m 10s', durTe: '16 నిమి 10 సె', enTitle: 'Vishvarupa Darshana Yoga', enSub: 'The cosmic vision of the universal form', teTitle: 'విశ్వరూపసందర్శన యోగము', teSub: 'శ్రీకృష్ణుని విశ్వరూప దర్శనం' },
  { n: 12, slug: 'ch12', file: 'Bhagavad Gita Chapter 12.html', audio: './audio/ch12.mp3', verses: 20, durEn: '5m 18s', durTe: '5 నిమి 18 సె', enTitle: 'Bhakti Yoga', enSub: 'The yoga of unwavering devotion', teTitle: 'భక్తి యోగము', teSub: 'ప్రియమైన భక్తుని లక్షణాలు మరియు భక్తి మార్గం' },
  { n: 13, slug: 'ch13', file: 'Bhagavad Gita Chapter 13.html', audio: './audio/ch13.mp3', verses: 34, durEn: '8m 22s', durTe: '8 నిమి 22 సె', enTitle: 'Kshetra Kshetrajna Vibhaga Yoga', enSub: 'The field and its knower', teTitle: 'క్షేత్రక్షేత్రజ్ఞవిభాగ యోగము', teSub: 'క్షేత్రము మరియు క్షేత్రజ్ఞుని వివేచన' },
  { n: 14, slug: 'ch14', file: 'Bhagavad Gita Chapter 14.html', audio: './audio/ch14.mp3', verses: 27, durEn: '6m 53s', durTe: '6 నిమి 53 సె', enTitle: 'Gunatraya Vibhaga Yoga', enSub: 'The three gunas of nature', teTitle: 'గుణత్రయవిభాగ యోగము', teSub: 'సత్వ, రజో, తమో గుణాల విశ్లేషణ' },
  { n: 15, slug: 'ch15', file: 'Bhagavad Gita Chapter 15.html', audio: './audio/ch15.mp3', verses: 20, durEn: '5m 21s', durTe: '5 నిమి 21 సె', enTitle: 'Purushottama Yoga', enSub: 'The supreme spirit beyond mutable & immutable', teTitle: 'పురుషోత్తమ యోగము', teSub: 'పురుషోత్తమ తత్త్వం మరియు అశ్వత్థ వృక్ష వర్ణన' },
  { n: 16, slug: 'ch16', file: 'Bhagavad Gita Chapter 16.html', audio: './audio/ch16.mp3', verses: 24, durEn: '~7 min', durTe: '~7 నిమి', enTitle: 'Daivasura Sampad Vibhaga Yoga', enSub: 'Divine and demonic tendencies', teTitle: 'దైవాసురసంపద్విభాగ యోగము', teSub: 'దైవ సంపద మరియు ఆసుర లక్షణాలు' },
  { n: 17, slug: 'ch17', file: 'Bhagavad Gita Chapter 17.html', audio: './audio/ch17.mp3', verses: 28, durEn: '7m 30s', durTe: '7 నిమి 30 సె', enTitle: 'Shraddhatraya Vibhaga Yoga', enSub: 'The three divisions of faith', teTitle: 'శ్రద్ధాత్రయవిభాగ యోగము', teSub: 'త్రివిధ శ్రద్ధలు, ఆహారం, యజ్ఞ దాన తపాలు' },
  { n: 18, slug: 'ch18', file: 'Bhagavad Gita Chapter 18.html', audio: './audio/ch18.mp3', verses: 78, durEn: '20m 29s', durTe: '20 నిమి 29 సె', enTitle: 'Moksha Sannyasa Yoga', enSub: 'Liberation through surrender & wisdom', teTitle: 'మోక్షసన్యాస యోగము', teSub: 'సన్యాస త్యాగ సారం మరియు మోక్షోపదేశం' },
];

export const ALL_CHAPTERS: ChapterMeta[] = [
  COMPANIONS[0],
  ...CHAPTERS,
  COMPANIONS[1],
];

export const DAILY_VERSES = [
  { ch: 2, idx: 47, ref: '2.47', labelEn: 'Karma Yoga Essence', labelTe: 'కర్మ యోగ సారం' },
  { ch: 2, idx: 70, ref: '2.70', labelEn: 'Ocean of Peace', labelTe: 'శాంతి సాగరం' },
  { ch: 9, idx: 22, ref: '9.22', labelEn: 'Divine Promise', labelTe: 'భగవత్ భరోసా' },
  { ch: 12, idx: 13, ref: '12.13', labelEn: 'Compassionate Devotee', labelTe: 'ప్రియ భక్తుడు' },
  { ch: 18, idx: 66, ref: '18.66', labelEn: 'Supreme Surrender', labelTe: 'శరణాగతి' },
  { ch: 4, idx: 7, ref: '4.7', labelEn: 'Restoration of Dharma', labelTe: 'ధర్మ సంస్థాపన' },
  { ch: 6, idx: 19, ref: '6.19', labelEn: 'Windless Lamp', labelTe: 'నిశ్చల దీపం' },
  { ch: 3, idx: 19, ref: '3.19', labelEn: 'Selfless Duty', labelTe: 'నిష్కామ కర్మ' },
  { ch: 5, idx: 18, ref: '5.18', labelEn: 'Equal Vision', labelTe: 'సమదర్శనం' },
  { ch: 7, idx: 7, ref: '7.7', labelEn: 'Pearls on a Thread', labelTe: 'మణిసూత్రం' },
  { ch: 9, idx: 26, ref: '9.26', labelEn: 'Humble Offering', labelTe: 'భక్తి నివేదన' },
  { ch: 11, idx: 55, ref: '11.55', labelEn: 'Devoted Action', labelTe: 'అనన్య భక్తి' },
  { ch: 15, idx: 15, ref: '15.15', labelEn: 'Dweller in Every Heart', labelTe: 'హృదయ నివాసి' },
  { ch: 2, idx: 58, ref: '2.58', labelEn: 'Steady Wisdom', labelTe: 'స్థితప్రజ్ఞత' },
  { ch: 1, idx: 1, ref: '1.1', labelEn: 'Opening Question', labelTe: 'ధర్మక్షేత్రం' },
];

export const CURATED_TOPICS: CuratedTopic[] = [
  {
    id: 'peace',
    titleEn: 'Peace & Overcoming Fear',
    titleTe: 'మనశ్శాంతి & భయ నివారణ',
    subEn: 'Equanimity in stress, sorrow, and uncertainty',
    subTe: 'దుఃఖం, భయం మరియు ఆందోళనలో స్థిరత్వం',
    verses: [
      { ch: 2, idx: 14, ref: '2.14', titleEn: 'Passing pairs of opposites', titleTe: 'శీతోష్ణ సుఖదుఃఖ సహనం' },
      { ch: 2, idx: 48, ref: '2.48', titleEn: 'Evenness of mind is Yoga', titleTe: 'సమత్వం యోగ ఉచ్యతే' },
      { ch: 2, idx: 70, ref: '2.70', titleEn: 'Stillness like the ocean', titleTe: 'సముద్రం వలె ప్రశాంతత' },
      { ch: 6, idx: 19, ref: '6.19', titleEn: 'Unflickering lamp in calm air', titleTe: 'నివాతదీప సమం' },
      { ch: 18, idx: 66, ref: '18.66', titleEn: 'Do not grieve — take refuge', titleTe: 'మా శుచః — శరణాగతి' },
    ],
  },
  {
    id: 'duty',
    titleEn: 'Selfless Action & Focus',
    titleTe: 'నిష్కామ కర్మ & కర్తవ్య నిష్ఠ',
    subEn: 'Acting with clarity without anxiety for results',
    subTe: 'ఫలాపేక్ష లేకుండా కర్తవ్యాన్ని నిర్వర్తించడం',
    verses: [
      { ch: 2, idx: 47, ref: '2.47', titleEn: 'Right to action alone', titleTe: 'కర్మణ్యేవాధికారస్తే' },
      { ch: 3, idx: 19, ref: '3.19', titleEn: 'Unattached action attains Supreme', titleTe: 'అసక్త కర్మాచరణ' },
      { ch: 3, idx: 30, ref: '3.30', titleEn: 'Offer all actions to Me', titleTe: 'మయి సర్వాణి కర్మాణి' },
      { ch: 18, idx: 48, ref: '18.48', titleEn: 'Never abandon natural duty', titleTe: 'సహజ కర్మ త్యజించవద్దు' },
    ],
  },
  {
    id: 'devotion',
    titleEn: 'Devotion & Divine Grace',
    titleTe: 'భక్తి & భగవత్ అనుగ్రహం',
    subEn: 'Love, humility, and Sri Krishna’s promise to devotees',
    subTe: 'అనన్య భక్తి, నమ్రత మరియు భగవంతుని అభయం',
    verses: [
      { ch: 9, idx: 22, ref: '9.22', titleEn: 'Yoga-Kshema guarantee', titleTe: 'యోగక్షేమం వహామ్యహం' },
      { ch: 9, idx: 26, ref: '9.26', titleEn: 'Leaf, flower, fruit, or water', titleTe: 'పత్రం పుష్పం ఫలం తోయం' },
      { ch: 11, idx: 55, ref: '11.55', titleEn: 'Without enmity toward any being', titleTe: 'నిర్వైరః సర్వభూతేషు' },
      { ch: 12, idx: 13, ref: '12.13', titleEn: 'Friendly & compassionate devotee', titleTe: 'మద్భక్తః స మే ప్రియః' },
      { ch: 15, idx: 15, ref: '15.15', titleEn: 'Seated in the heart of all', titleTe: 'సర్వస్య చాహం హృది' },
    ],
  },
  {
    id: 'mind',
    titleEn: 'Mastery of Mind & Anger',
    titleTe: 'మనోనిగ్రహం & క్రోధ జయం',
    subEn: 'Uplifting yourself through steadiness and practice',
    subTe: 'అభ్యాస వైరాగ్యాలతో మనస్సును జయించడం',
    verses: [
      { ch: 2, idx: 62, ref: '2.62', titleEn: 'Root of desire and anger', titleTe: 'సంగాత్ సంజాయతే కామః' },
      { ch: 2, idx: 63, ref: '2.63', titleEn: 'Delusion from unchecked anger', titleTe: 'క్రోధాద్భవతి సమ్మోహః' },
      { ch: 6, idx: 5, ref: '6.5', titleEn: 'Elevate the self by the Self', titleTe: 'ఉద్ధరేదాత్మనాత్మానం' },
      { ch: 6, idx: 35, ref: '6.35', titleEn: 'Practice & dispassion tame the mind', titleTe: 'అభ్యాసేన తు కౌంతేయ' },
    ],
  },
  {
    id: 'atman',
    titleEn: 'Eternal Self & Dharma',
    titleTe: 'ఆత్మతత్త్వం & ధర్మ సంస్థాపన',
    subEn: 'Immortality of the Atman and Divine descent',
    subTe: 'ఆత్మ నిత్యత్వం మరియు ధర్మ రక్షణ',
    verses: [
      { ch: 2, idx: 20, ref: '2.20', titleEn: 'The unborn, eternal Self', titleTe: 'న జాయతే మ్రియతే వా' },
      { ch: 2, idx: 22, ref: '2.22', titleEn: 'Worn garments, ever-new soul', titleTe: 'వాసాంసి జీర్ణాని యథా' },
      { ch: 4, idx: 7, ref: '4.7', titleEn: 'Whenever dharma declines', titleTe: 'యదా యదా హి ధర్మస్య' },
      { ch: 4, idx: 8, ref: '4.8', titleEn: 'Age after age for protection', titleTe: 'పరిత్రాణాయ సాధూనాం' },
    ],
  },
];

export const ART_FILES: string[] = [
  ...Array.from({ length: 11 }, (_, i) => `art/dhyana/s${String(i).padStart(2, '0')}.jpg`),
  ...Array.from({ length: 12 }, (_, i) => `art/ch01/s${String(i).padStart(2, '0')}.jpg`),
  ...Array.from({ length: 14 }, (_, i) => `art/ch02/s${String(i).padStart(2, '0')}.jpg`),
  ...Array.from({ length: 11 }, (_, i) => `art/ch03/s${String(i).padStart(2, '0')}.jpg`),
  ...Array.from({ length: 11 }, (_, i) => `art/ch04/s${String(i).padStart(2, '0')}.jpg`),
  ...Array.from({ length: 10 }, (_, i) => `art/ch05/s${String(i).padStart(2, '0')}.jpg`),
  ...Array.from({ length: 12 }, (_, i) => `art/ch06/s${String(i).padStart(2, '0')}.jpg`),
  ...Array.from({ length: 10 }, (_, i) => `art/ch07/s${String(i).padStart(2, '0')}.jpg`),
  ...['00', '01', '02', '03', '06', '07', '08', '09', '11', '12', '13', '17', '18'].map((n) => `art/ch12/s${n}.jpg`),
  ...Array.from({ length: 7 }, (_, i) => `art/pool/p${String(i).padStart(2, '0')}.jpg`),
];

export function findChapterMeta(chNum: number): ChapterMeta | undefined {
  return ALL_CHAPTERS.find((c) => c.n === chNum);
}

export function hasVoiceVariant(slug: string): boolean {
  return /^ch\d\d$/.test(slug);
}

export function getAudioUrlForVoice(slug: string, defaultAudio: string, voice: VoiceGender): string {
  if (voice === 'female' && hasVoiceVariant(slug)) {
    return `./audio/female/${slug}.mp3`;
  }
  return defaultAudio;
}
