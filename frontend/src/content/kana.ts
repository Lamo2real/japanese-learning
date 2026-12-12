// Chapters 1 to 6: hiragana and katakana, built from compact tables.
// Word sessions pick words whose every character has already been taught (real words early, research section 2).
import type { Chapter, Item, Session } from './types'

type K = [kana: string, romaji: string, hint: string]

const H: K[] = [
  ['あ', 'a', 'A cross with a big loop: someone throwing their arms out, "Ah!"'],
  ['い', 'i', 'Two eels side by side: "ee"'],
  ['う', 'u', 'Someone bent over with a stomach ache: "oo"'],
  ['え', 'e', 'A bird with a crest tilting its head: "eh?"'],
  ['お', 'o', 'A golfer and the ball (the dot) dropping in: "Oh!"'],
  ['か', 'ka', 'A blade with a spark: "ka!" as the sword strikes'],
  ['き', 'ki', 'A key with two teeth'],
  ['く', 'ku', "A cuckoo's open beak"],
  ['け', 'ke', 'A keg standing next to a post'],
  ['こ', 'ko', 'Two koi fish swimming one above the other'],
  ['さ', 'sa', 'A face looking down with a sigh: "sa"'],
  ['し', 'shi', 'A fishhook: she goes fishing'],
  ['す', 'su', 'A swing with a loop in the rope: "su"'],
  ['せ', 'se', 'A mouth with one big tooth, saying something'],
  ['そ', 'so', 'A zigzag stitch: sewing (so)'],
  ['た', 'ta', 'Looks like the letters t and a squeezed together'],
  ['ち', 'chi', 'A cheerleader kicking: also a backwards 5'],
  ['つ', 'tsu', 'One big curling wave: tsunami'],
  ['て', 'te', 'An arm reaching out its hand (te means hand)'],
  ['と', 'to', 'A toe with a splinter stuck in it'],
  ['な', 'na', 'A nun kneeling in prayer'],
  ['に', 'ni', 'A knee (ni) beside a post'],
  ['ぬ', 'nu', 'Noodles twirled on chopsticks'],
  ['ね', 'ne', 'A cat (neko) with a curled tail'],
  ['の', 'no', 'A "no entry" swirl'],
  ['は', 'ha', 'Like a capital H with an a: "Ha!"'],
  ['ひ', 'hi', 'A big grin: "hee hee"'],
  ['ふ', 'fu', 'Mount Fuji with clouds around it'],
  ['へ', 'he', 'A roof: "Hey, up here!"'],
  ['ほ', 'ho', 'A decorated tree: "ho ho ho"'],
  ['ま', 'ma', 'Mama with a bow in her hair'],
  ['み', 'mi', 'Looks like the number 21: me at 21'],
  ['む', 'mu', 'A cow with a tail: "moo"'],
  ['め', 'me', 'An eye (me) with a tear loop'],
  ['も', 'mo', 'A hook catching more fish (mo)'],
  ['や', 'ya', 'A yak with horns'],
  ['ゆ', 'yu', 'A fish doing a U-turn'],
  ['よ', 'yo', 'A yo-yo hanging from a finger'],
  ['ら', 'ra', 'A rabbit sitting up'],
  ['り', 'ri', 'Two reeds by the river'],
  ['る', 'ru', 'A road ending in a loop: route (ru)'],
  ['れ', 're', 'A runner leaning in to race'],
  ['ろ', 'ro', 'Like る without the loop: an open road'],
  ['わ', 'wa', 'A swan gliding, its back a smooth curve: "wa"'],
  ['を', 'wo', 'Someone jumping over a rope: "whoa!" (said "o", used as a particle)'],
  ['ん', 'n', 'A handwritten n'],
]

const KT: K[] = [
  ['ア', 'a', 'An axe'], ['イ', 'i', 'An easel'], ['ウ', 'u', 'う wearing a flat hat'], ['エ', 'e', 'An elevator shaft'],
  ['オ', 'o', 'An opera singer with arms out'], ['カ', 'ka', 'か without its spark'], ['キ', 'ki', 'A key with three teeth'],
  ['ク', 'ku', "A cook's bent hat"], ['ケ', 'ke', 'A capital K bent over'], ['コ', 'ko', 'A corner'],
  ['サ', 'sa', 'A saddle'], ['シ', 'shi', 'She smiles: dots stacked on the left, the stroke sweeps UP'],
  ['ス', 'su', "A sumo wrestler's legs"], ['セ', 'se', 'Like せ with a sharp corner'],
  ['ソ', 'so', 'Dots side by side, the stroke falls DOWN (compare ン)'], ['タ', 'ta', 'ク with an extra line inside'],
  ['チ', 'chi', 'A cheerleader with a flat hat'], ['ツ', 'tsu', 'Two dots on top, the stroke falls DOWN (compare シ)'],
  ['テ', 'te', 'A telephone pole'], ['ト', 'to', 'A totem pole'], ['ナ', 'na', 'A knife on a cross'],
  ['ニ', 'ni', 'Two lines, like に without the post'], ['ヌ', 'nu', 'Chopsticks crossed over noodles'],
  ['ネ', 'ne', 'A net on a pole'], ['ノ', 'no', 'One slash: "No."'], ['ハ', 'ha', 'Two lines spreading out: "ha!"'],
  ['ヒ', 'hi', 'A heel'], ['フ', 'fu', 'A hook: like ふ simplified'], ['ヘ', 'he', 'The same roof as へ'],
  ['ホ', 'ho', 'A cross with two legs: holy'], ['マ', 'ma', "Mama's pointed nose"], ['ミ', 'mi', 'Three lines'],
  ['ム', 'mu', "A cow's head: moo"], ['メ', 'me', 'An X marks the spot on your map'], ['モ', 'mo', 'も with more straight lines'],
  ['ヤ', 'ya', 'A yak'], ['ユ', 'yu', 'A U-shaped tube on its side'], ['ヨ', 'yo', 'A yo-yo seen from the side'],
  ['ラ', 'ra', 'A rabbit ear above a hook'], ['リ', 'ri', 'Like り, straighter'], ['ル', 'ru', 'Two roots'],
  ['レ', 're', 'A check mark: right'], ['ロ', 'ro', 'A box on the road'], ['ワ', 'wa', 'A wine glass tipped over'],
  ['ヲ', 'wo', 'Rare: the particle を in katakana'], ['ン', 'n', 'A dot and a stroke sweeping UP (compare ソ)'],
]

const DAKU: K[] = [
  ['が', 'ga', ''], ['ぎ', 'gi', ''], ['ぐ', 'gu', ''], ['げ', 'ge', ''], ['ご', 'go', ''],
  ['ざ', 'za', ''], ['じ', 'ji', ''], ['ず', 'zu', ''], ['ぜ', 'ze', ''], ['ぞ', 'zo', ''],
  ['だ', 'da', ''], ['ぢ', 'di', 'Rare: sounds like じ'], ['づ', 'du', 'Rare: sounds like ず'], ['で', 'de', ''], ['ど', 'do', ''],
  ['ば', 'ba', ''], ['び', 'bi', ''], ['ぶ', 'bu', ''], ['べ', 'be', ''], ['ぼ', 'bo', ''],
  ['ぱ', 'pa', ''], ['ぴ', 'pi', ''], ['ぷ', 'pu', ''], ['ぺ', 'pe', ''], ['ぽ', 'po', ''],
]

const YOUON = ['き', 'し', 'ち', 'に', 'ひ', 'み', 'り', 'ぎ', 'じ', 'び', 'ぴ']
const ROMA_STEM: Record<string, string> = { き: 'k', し: 'sh', ち: 'ch', に: 'n', ひ: 'h', み: 'm', り: 'r', ぎ: 'g', じ: 'j', び: 'b', ぴ: 'p' }
const SMALL: [string, string][] = [['ゃ', 'a'], ['ゅ', 'u'], ['ょ', 'o']]

function youon(base: string, kata = false): K[] {
  const stem = ROMA_STEM[base]
  return SMALL.map(([s, v]) => {
    const kana = base + s
    const romaji = stem.endsWith('h') || stem === 'j' ? stem + v : stem + 'y' + v
    return [kata ? toKata(kana) : kana, romaji, `${kata ? toKata(base) : base} plus a small ${kata ? toKata(s) : s}: one quick sound`]
  })
}

const toKata = (s: string) => s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60))

const DAKU_HINT = 'Two small marks (dakuten) make the sound voiced: k→g, s→z, t→d, h→b'
const HANDAKU_HINT = 'A small circle (handakuten) turns h into p'

function kanaItem([kana, romaji, hint]: K, kata = false): Item {
  const h = hint || (/^p/.test(romaji) ? HANDAKU_HINT : DAKU_HINT)
  return { id: `${kata ? 'kt' : 'k'}.${romaji}`, jp: kana, en: romaji, kind: 'kana', hint: h }
}

// [kana, english]. Order matters: earlier words are used first.
const HW: [string, string][] = [
  ['あい', 'love'], ['いえ', 'house'], ['うえ', 'above'], ['かお', 'face'], ['あお', 'blue'], ['あか', 'red'], ['あき', 'autumn'],
  ['いけ', 'pond'], ['えき', 'station'], ['こえ', 'voice'], ['かさ', 'umbrella'], ['すし', 'sushi'], ['しお', 'salt'], ['あさ', 'morning'],
  ['いす', 'chair'], ['うし', 'cow'], ['おかし', 'sweets'], ['せき', 'seat'], ['すいか', 'watermelon'], ['きく', 'to listen'],
  ['ここ', 'here'], ['そこ', 'there'], ['うそ', 'a lie'], ['しか', 'deer'], ['すき', 'liked, favourite'], ['くさ', 'grass'],
  ['おいしい', 'delicious'], ['いく', 'to go'], ['かく', 'to write'], ['あそこ', 'over there'], ['さけ', 'salmon, sake'], ['きおく', 'memory'],
  ['たこ', 'octopus'], ['くち', 'mouth'], ['つくえ', 'desk'], ['て', 'hand'], ['そと', 'outside'], ['なつ', 'summer'], ['ねこ', 'cat'],
  ['いぬ', 'dog'], ['はな', 'flower, nose'], ['ひと', 'person'], ['ふね', 'boat'], ['ほし', 'star'], ['まち', 'town'], ['みみ', 'ear'],
  ['むし', 'insect'], ['め', 'eye'], ['もも', 'peach'], ['はし', 'chopsticks, bridge'], ['さかな', 'fish'], ['なまえ', 'name'],
  ['あたま', 'head'], ['にく', 'meat'], ['やま', 'mountain'], ['ゆき', 'snow'], ['よる', 'night'], ['そら', 'sky'], ['くるま', 'car'],
  ['わたし', 'I, me'], ['ほん', 'book'], ['みず', 'water'], ['かぜ', 'wind, a cold'], ['ひだり', 'left'], ['みぎ', 'right'], ['でんわ', 'telephone'],
  ['ごはん', 'rice, a meal'], ['かばん', 'bag'], ['からだ', 'body'], ['えんぴつ', 'pencil'], ['さんぽ', 'a walk'], ['てがみ', 'letter'],
  ['でんしゃ', 'train'], ['しゃしん', 'photo'], ['おちゃ', 'green tea'], ['いしゃ', 'doctor'], ['ひゃく', 'hundred'], ['りょこう', 'travel'],
  ['きょう', 'today'], ['じゅぎょう', 'class (lesson)'], ['ぎゅうにゅう', 'milk'], ['びょういん', 'hospital'],
  ['きって', 'postage stamp'], ['きっぷ', 'ticket'], ['がっこう', 'school'], ['ざっし', 'magazine'], ['ちょっと', 'a little'],
  ['おかあさん', 'mother'], ['おとうさん', 'father'], ['おばあさん', 'grandmother'], ['おばさん', 'aunt'], ['おにいさん', 'older brother'],
  ['せんせい', 'teacher'], ['とけい', 'clock'], ['びよういん', 'hair salon'], ['ゆうめい', 'famous'],
  ['きゅうり', 'cucumber'], ['しょうゆ', 'soy sauce'], ['ぎゅうどん', 'beef rice bowl'], ['りょうり', 'cooking'], ['ちゃわん', 'rice bowl'],
  ['じしょ', 'dictionary'], ['としょかん', 'library'], ['しゅくだい', 'homework'], ['くうこう', 'airport'], ['こうえん', 'park'],
  ['いっしょ', 'together'], ['まっすぐ', 'straight ahead'], ['おとうと', 'younger brother'], ['いもうと', 'younger sister'],
  ['おじいさん', 'grandfather'], ['おじさん', 'uncle'], ['おねえさん', 'older sister'], ['ありがとう', 'thank you'],
  ['ゆうびんきょく', 'post office'], ['ひゃくえん', '100 yen'],
]

const KW: [string, string][] = [
  ['アイス', 'ice cream'], ['カメラ', 'camera'], ['ホテル', 'hotel'], ['テニス', 'tennis'], ['トマト', 'tomato'], ['メモ', 'memo'],
  ['ミルク', 'milk'], ['ナイフ', 'knife'], ['ハム', 'ham'], ['ワイン', 'wine'], ['ネクタイ', 'necktie'], ['タオル', 'towel'],
  ['クラス', 'class (group)'], ['メロン', 'melon'], ['レモン', 'lemon'], ['ロンドン', 'London'], ['ヨーヨー', 'yo-yo'],
  ['テレビ', 'TV'], ['バス', 'bus'], ['パン', 'bread'], ['ドア', 'door'], ['ペン', 'pen'], ['ゲーム', 'game'], ['コーヒー', 'coffee'],
  ['ケーキ', 'cake'], ['ラーメン', 'ramen'], ['タクシー', 'taxi'], ['スーパー', 'supermarket'], ['デパート', 'department store'],
  ['ジュース', 'juice'], ['ビール', 'beer'], ['ボールペン', 'ballpoint pen'], ['アメリカ', 'America'], ['イギリス', 'the UK'],
  ['シャツ', 'shirt'], ['チョコレート', 'chocolate'], ['ニュース', 'news'], ['コンピューター', 'computer'],
  ['ベッド', 'bed'], ['カップ', 'cup'], ['サッカー', 'soccer'], ['パーティー', 'party'], ['フォーク', 'fork'], ['ティッシュ', 'tissue'],
  ['ファイル', 'file'], ['ディズニー', 'Disney'],
  ['スキー', 'skiing'], ['セーター', 'sweater'], ['ノート', 'notebook'], ['メール', 'email'], ['トイレ', 'toilet'], ['レストラン', 'restaurant'],
  ['ハンバーガー', 'hamburger'], ['サンドイッチ', 'sandwich'], ['ピザ', 'pizza'], ['バナナ', 'banana'], ['ギター', 'guitar'], ['ピアノ', 'piano'],
  ['カレー', 'curry'], ['スマホ', 'smartphone'], ['アニメ', 'anime'], ['マンガ', 'manga'], ['カラオケ', 'karaoke'], ['コンビニ', 'convenience store'],
  ['チケット', 'ticket'], ['メニュー', 'menu'], ['シャワー', 'shower'], ['エレベーター', 'elevator'], ['ソファー', 'sofa'],
]

function wordItem([jp, en]: [string, string], kata: boolean): Item {
  return { id: `${kata ? 'kw' : 'hw'}.${[...jp].map((c) => c.charCodeAt(0).toString(36)).join('')}`, jp, en, kind: 'word' }
}

type Plan = { title: string; goal: string; teach?: string; kana?: K[]; words?: number; extraKnown?: string }

function build(n: number, title: string, jpTitle: string, summary: string, plans: Plan[], kata: boolean,
  known: Set<string>, pool: [string, string][], used: Set<string>): Chapter {
  const sessions: Session[] = plans.map((p, i) => {
    const items: Item[] = []
    for (const k of p.kana ?? []) {
      items.push(kanaItem(k, kata))
      for (const c of k[0]) known.add(c)
    }
    for (const c of p.extraKnown ?? '') known.add(c)
    if (p.words) {
      const target = Math.min(6, items.length + p.words)
      for (const w of pool) {
        if (items.length >= target) break
        if (used.has(w[0]) || ![...w[0]].every((c) => known.has(c))) continue
        used.add(w[0])
        items.push(wordItem(w, kata))
      }
    }
    return { id: `c${String(n).padStart(2, '0')}.s${String(i + 1).padStart(2, '0')}`, title: p.title, goal: p.goal, teach: p.teach, items }
  })
  // Review sessions that ran out of new words revisit this chapter's items (spread, deterministic).
  sessions.forEach((x, i) => {
    const earlier = sessions.slice(0, i).flatMap((e) => e.items)
    for (let k = 0; x.items.length < 4 && k < earlier.length; k++) {
      const pick = earlier[(k * 7) % earlier.length]
      if (!x.items.includes(pick)) x.items.push(pick)
    }
  })
  return { id: `c${String(n).padStart(2, '0')}`, n, title, jpTitle, summary, sessions }
}

const row = (t: K[], from: string, to: string) => t.slice(t.findIndex((k) => k[0] === from), t.findIndex((k) => k[0] === to) + 1)
const byKana = (t: K[], s: string) => [...s].map((c) => t.find((k) => k[0] === c)!)

export function kanaChapters(): Chapter[] {
  const known = new Set<string>()
  const used = new Set<string>()
  const ch1 = build(1, 'Hiragana: first sounds', 'ひらがな いち', 'The five vowels plus the k and s rows, and your first real words.', [
    { title: 'Three vowels', goal: 'Read and type あ, い and う.', kana: byKana(H, 'あいう'),
      teach: 'Hiragana is the main Japanese alphabet. Each character is one sound (a syllable), and they never change how they sound.\n\nLook at each shape, read its memory hook, and say the sound out loud. Saying it helps it stick.' },
    { title: 'All five vowels', goal: 'Read and type え and お, and all five vowels.', kana: byKana(H, 'えお'), words: 2 },
    { title: 'The k sounds', goal: 'Read か, き and く.', kana: byKana(H, 'かきく'), words: 1 },
    { title: 'More k sounds', goal: 'Read け and こ, and k words.', kana: byKana(H, 'けこ'), words: 2 },
    { title: 'The s sounds', goal: 'Read さ, し and す.', kana: byKana(H, 'さしす'), teach: 'Watch out: し is said "shi", not "si". Japanese has no "si" sound.' },
    { title: 'More s sounds', goal: 'Read せ and そ.', kana: byKana(H, 'せそ'), words: 2 },
    { title: 'Word builder', goal: 'Read whole words made from your kana.', words: 5 },
    { title: 'Look-alikes', goal: 'Tell apart kana that look alike, like さ and き.', words: 4,
      teach: 'Some kana look like each other. The best fix is to practise them side by side, so this lesson mixes them on purpose. Mistakes here are useful: they show your brain where the differences are.' },
    { title: 'Everyday words', goal: 'Read words you might see in Japan.', words: 5 },
    { title: 'Row review', goal: 'Recall all 15 kana from memory.', words: 4 },
  ], false, known, HW, used)

  const ch2 = build(2, 'Hiragana: the middle rows', 'ひらがな に', 'The t, n, h and m rows.', [
    { title: 'The t sounds', goal: 'Read た, ち and つ.', kana: byKana(H, 'たちつ'), teach: 'ち is said "chi" and つ is said "tsu". These are the two surprises in this row.' },
    { title: 'More t sounds', goal: 'Read て and と.', kana: byKana(H, 'てと'), words: 2 },
    { title: 'The n sounds', goal: 'Read な, に and ぬ.', kana: byKana(H, 'なにぬ'), words: 1 },
    { title: 'More n sounds', goal: 'Read ね and の.', kana: byKana(H, 'ねの'), words: 2, teach: 'ぬ, ね and め look alike. ぬ and ね both have a loop at the end, and ね has a straight stroke on the left.' },
    { title: 'The h sounds', goal: 'Read は, ひ and ふ.', kana: byKana(H, 'はひふ'), words: 1, teach: 'ふ sits between "fu" and "hu": blow gently, like cooling soup.' },
    { title: 'More h sounds', goal: 'Read へ and ほ.', kana: byKana(H, 'へほ'), words: 2 },
    { title: 'The m sounds', goal: 'Read ま, み and む.', kana: byKana(H, 'まみむ'), words: 1 },
    { title: 'More m sounds', goal: 'Read め and も.', kana: byKana(H, 'めも'), words: 2 },
    { title: 'Word builder', goal: 'Read words from all four rows.', words: 5 },
    { title: 'Row review', goal: 'Recall all 20 kana from memory.', words: 5 },
  ], false, known, HW, used)

  const ch3 = build(3, 'Hiragana: complete set', 'ひらがな さん', 'The last rows, ん, and the voiced marks.', [
    { title: 'y sounds', goal: 'Read や, ゆ and よ.', kana: byKana(H, 'やゆよ'), words: 1 },
    { title: 'r sounds', goal: 'Read ら, り, る, れ and ろ.', kana: row(H, 'ら', 'ろ'), teach: 'The Japanese r is a light tap of the tongue, between r, l and d.' },
    { title: 'わ, を and ん', goal: 'Read the last three basic kana.', kana: byKana(H, 'わをん'), words: 2,
      teach: 'を sounds like お. It is only ever used as a particle (it marks the object of a verb). ん is the only kana that is just a consonant.' },
    { title: 'Voiced: g and z', goal: 'Read が to ぞ.', kana: byKana(DAKU, 'がぎぐざじず'),
      teach: 'Two little marks, called dakuten, make a sound "voiced": か becomes が (ga), さ becomes ざ (za). You don\'t need new shapes, just the rule.' },
    { title: 'More g and z', goal: 'Read the rest of the g and z kana.', kana: byKana(DAKU, 'げごぜぞ'), words: 2 },
    { title: 'Voiced: d', goal: 'Read だ, で and ど.', kana: byKana(DAKU, 'だでど'), words: 2, extraKnown: 'ぢづ' },
    { title: 'Voiced: b', goal: 'Read ば to ぼ.', kana: row(DAKU, 'ば', 'ぼ'), words: 1 },
    { title: 'Half-voiced: p', goal: 'Read ぱ to ぽ.', kana: row(DAKU, 'ぱ', 'ぽ'), words: 1,
      teach: 'A small circle, called handakuten, turns the h row into p: は becomes ぱ (pa).' },
    { title: 'Word builder', goal: 'Read words using every kana so far.', words: 6 },
    { title: 'Hiragana review', goal: 'Recall all basic hiragana.', words: 6 },
  ], false, known, HW, used)

  const ch4 = build(4, 'Hiragana: combos and rhythm', 'ひらがな よん', 'Combined sounds, the small っ, and long vowels.', [
    { title: 'Combos: k and sh', goal: 'Read きゃ and しゃ style sounds.', kana: [...youon('き'), ...youon('し')],
      teach: 'A small ゃ, ゅ or ょ after an i-sound kana squeezes two kana into one quick sound: き + ゃ = きゃ (kya). Say it in one beat, not "ki-ya".' },
    { title: 'Combos: ch and n', goal: 'Read ちゃ and にゃ style sounds.', kana: [...youon('ち'), ...youon('に')], words: 1 },
    { title: 'Combos: h, m and r', goal: 'Read ひゃ, みゃ and りゃ style sounds.', kana: [...youon('ひ'), ...youon('り')], words: 2 },
    { title: 'Voiced combos', goal: 'Read ぎゃ, じゃ and びゃ style sounds.', kana: [...youon('ぎ'), ...youon('じ')], words: 1 },
    { title: 'Long vowels', goal: 'Hear and write long vowels.', words: 5, extraKnown: 'みゃみゅみょびゃびゅびょぴゃぴゅぴょ',
      teach: 'Some vowels are held for two beats. In hiragana you write the extra beat: おかあさん (o-ka-a-san), せんせい (se-n-se-i, said "sensee"), とう (said "too").\n\nLength changes meaning: おばさん is "aunt", おばあさん is "grandmother".' },
    { title: 'The small っ', goal: 'Read and type double consonants.', words: 5, extraKnown: 'っ',
      teach: 'A small っ is a tiny pause, like the gap in "hot tub". きって (kitte) means stamp. To type it, double the next letter: k-i-t-t-e.' },
    { title: 'Tricky pairs', goal: 'Tell びょういん from びよういん.', words: 5,
      teach: 'びょういん (hospital, 4 beats) and びよういん (hair salon, 5 beats) differ by one small ょ. Small kana matter.' },
    { title: 'Word builder', goal: 'Read longer words.', words: 5 },
    { title: 'Family words', goal: 'Read family words with long vowels.', words: 5 },
    { title: 'Hiragana mastery', goal: 'Recall everything in hiragana.', words: 6 },
  ], false, known, HW, used)

  const kknown = new Set<string>()
  const kused = new Set<string>()
  const ch5 = build(5, 'Katakana: the basics', 'カタカナ いち', 'Katakana, the alphabet for foreign words.', [
    { title: 'Katakana vowels', goal: 'Read ア to オ.', kana: row(KT, 'ア', 'オ'),
      teach: 'Katakana has the same sounds as hiragana, with sharper shapes. Japan uses it for foreign words (コーヒー, coffee), names and emphasis.' },
    { title: 'k row', goal: 'Read カ to コ.', kana: row(KT, 'カ', 'コ'), words: 1 },
    { title: 's row', goal: 'Read サ to ソ.', kana: row(KT, 'サ', 'ソ'), words: 1 },
    { title: 't row', goal: 'Read タ to ト.', kana: row(KT, 'タ', 'ト'), words: 2,
      teach: 'The famous trap: シ and ツ, ソ and ン. In シ and ン the last stroke sweeps UP from the bottom left. In ツ and ソ it falls DOWN from the top.' },
    { title: 'n row', goal: 'Read ナ to ノ.', kana: row(KT, 'ナ', 'ノ'), words: 2 },
    { title: 'h row', goal: 'Read ハ to ホ.', kana: row(KT, 'ハ', 'ホ'), words: 2 },
    { title: 'm row', goal: 'Read マ to モ.', kana: row(KT, 'マ', 'モ'), words: 3 },
    { title: 'y, w and ン', goal: 'Read ヤ ユ ヨ ワ ヲ ン.', kana: [...row(KT, 'ヤ', 'ヨ'), ...byKana(KT, 'ワヲン')], words: 1 },
    { title: 'r row', goal: 'Read ラ to ロ.', kana: row(KT, 'ラ', 'ロ'), words: 3 },
    { title: 'Look-alikes', goal: 'Win against シ ツ ソ ン.', words: 5 },
  ], true, kknown, KW, kused)

  const kd = DAKU.map(([k, r, h]): K => [toKata(k), r, h])
  const ch6 = build(6, 'Katakana: loanwords', 'カタカナ に', 'Voiced katakana, the long ー, combos and real loanwords.', [
    { title: 'Voiced g and z', goal: 'Read ガ to ゾ.', kana: [...row(kd, 'ガ', 'ゴ').slice(0, 3), ...row(kd, 'ザ', 'ゾ').slice(0, 3)] },
    { title: 'More voiced', goal: 'Read the rest of g and z, and the d row.', kana: [...row(kd, 'ガ', 'ゴ').slice(3), ...row(kd, 'ザ', 'ゾ').slice(3), ...byKana(kd, 'デド')], words: 1, extraKnown: 'ダヂヅ' },
    { title: 'b and p', goal: 'Read バ to ポ.', kana: [...byKana(kd, 'バビブ'), ...byKana(kd, 'パピプ')], words: 2, extraKnown: 'ベボペポ' },
    { title: 'The long mark ー', goal: 'Read long vowels in katakana.', words: 5, extraKnown: 'ー',
      teach: 'Katakana shows a long vowel with a dash: ー. コーヒー is ko-o-hi-i (coffee). Hold the sound for an extra beat. In vertical writing the dash turns vertical.' },
    { title: 'Café words', goal: 'Read food and drink loanwords.', words: 5 },
    { title: 'Combos', goal: 'Read キャ, シャ, チャ, ジュ style sounds.', kana: [...youon('し', true), ...youon('ち', true)], words: 1, extraKnown: 'キャキュキョジャジュジョ' },
    { title: 'Small ッ', goal: 'Read double consonants in katakana.', words: 5, extraKnown: 'ッ',
      teach: 'Just like っ, a small ッ is a short pause: ベッド (bed), カップ (cup).' },
    { title: 'New sounds', goal: 'Read sounds made for foreign words.', words: 4, extraKnown: 'ァィェォュフ',
      teach: 'Katakana can build sounds Japanese lacks: フォ (fo), ティ (ti), ファ (fa), ディ (di). A big kana plus a small vowel kana.' },
    { title: 'City words', goal: 'Read signs you would see in a city.', words: 6 },
    { title: 'Katakana mastery', goal: 'Recall everything in katakana.', words: 6 },
  ], true, kknown, KW, kused)

  return [ch1, ch2, ch3, ch4, ch5, ch6]
}

export const HIRAGANA_TABLE = H.map(([k, r]) => [k, r] as const)
export const KATAKANA_TABLE = KT.map(([k, r]) => [k, r] as const)
export const DAKUTEN_TABLE = DAKU.map(([k, r]) => [k, r] as const)
export const toKatakana = toKata
