# Research: How Adult English Speakers Best Learn Japanese (Kana Only)

Scope: hiragana and katakana only, no kanji. Target product: a Duolingo-style app with 5-minute sessions, 10 sessions per chapter, an end-of-session test, and a chapter test.

## 1. Memory science

### Spaced repetition and scheduling

Distributed practice reliably beats massed practice for verbal material, and the optimal gap grows with the desired retention interval (Cepeda et al., 2006, https://doi.org/10.1037/0033-2909.132.3.354; Cepeda et al., 2008, https://doi.org/10.1111/j.1467-9280.2008.02209.x).

SM-2 (Wozniak, 1990, https://super-memory.com/english/ol/sm2.htm) uses a per-item "ease factor" and fixed interval multipliers. It cannot target a specific retention rate. FSRS (Free Spaced Repetition Scheduler) models each item's difficulty, stability, and retrievability and schedules the next review when predicted recall falls to a chosen target, typically 0.9 (Ye, Su and Cao, 2022, KDD, https://doi.org/10.1145/3534678.3539081). On the open benchmark of millions of Anki reviews, FSRS predicts recall more accurately than SM-2 and achieves equal retention with fewer reviews (https://github.com/open-spaced-repetition/srs-benchmark). Duolingo's half-life regression (Settles and Meeder, 2016, https://aclanthology.org/P16-1174/) similarly models forgetting per item.

### Testing effect and retrieval practice

Retrieving an item produces more durable learning than restudying it (Roediger and Karpicke, 2006, https://doi.org/10.1111/j.1467-9280.2006.01693.x). Once an item has been recalled, dropping it from further testing sharply harms long-term retention, while dropping it from study does not (Karpicke and Roediger, 2008, Science, https://doi.org/10.1126/science.1152408). Recall formats (typing an answer) produce larger gains than recognition (multiple choice) when feedback is given (Kang, McDermott and Roediger, 2007, https://doi.org/10.1080/09541440601056620). Feedback that shows the correct answer is what makes testing effective for items the learner gets wrong (Pashler et al., 2005, https://doi.org/10.1037/0278-7393.31.1.3).

### Interleaving and desirable difficulties

Mixing categories during practice improves discrimination between similar items (Kornell and Bjork, 2008, https://doi.org/10.1111/j.1467-9280.2008.02127.x; Rohrer and Taylor, 2007, https://doi.org/10.1007/s11251-007-9015-8). The benefit comes mainly from juxtaposing confusable items (Birnbaum et al., 2013, https://doi.org/10.3758/s13421-012-0272-7). This matters for kana pairs such as さ/ち, ぬ/め, わ/ね/れ, シ/ツ, ソ/ン, and ク/ケ/タ. "Desirable difficulties" (Bjork, 1994; Bjork and Bjork, 2011) covers spacing, interleaving, and generation: they slow apparent progress but improve retention.

### Dual coding and mnemonics

Pairing a verbal code with an image creates two retrieval routes (Paivio, 1986, Mental Representations, Oxford University Press). The keyword mnemonic produced large gains in L2 vocabulary recall (Atkinson and Raugh, 1975, https://doi.org/10.1037/0278-7393.1.2.126). For kana specifically, Quackenbush and Ohso (1983, Hiragana in 48 Minutes, Curriculum Development Centre, Canberra) used picture mnemonics that let learners recognize all basic hiragana within about an hour. Mnemonics are a scaffold: they speed initial encoding, then spaced retrieval must make recognition automatic.

## 2. Kana acquisition

### Order and grouping

There is no strong experimental evidence favoring one order, but gojuon rows (あ, か, さ, た, な, は, ま, や, ら, わ, ん) are the convention in every major textbook (Banno et al., Genki, 3rd ed., 2020, The Japan Times), and map to how dakuten work. A sensible sequence:

1. Hiragana basic 46 by row, about 5 characters per new set.
2. Dakuten and handakuten (が, ざ, だ, ば, ぱ) taught as a rule applied to known rows, not as new characters.
3. Youon (きゃ, しゅ, ちょ) as combinations of known characters.
4. Small っ (doubled consonant) and long vowels (おかあさん, とうきょう), which are timing distinctions English speakers often miss.
5. Katakana in the same order, then the long-vowel mark ー and extended combinations (ティ, ファ, ヴ) used in loanwords.

Because interleaving helps discrimination, confusable pairs should be deliberately tested together once both are introduced. Introducing kana inside real words early (すし, ねこ, テレビ) gives meaning and supports later vocabulary.

### Recognition vs production

Recognition (see kana, pick sound) is easier and should come first, but production (hear or see romaji, produce kana) gives stronger retention (generation effect: Slamecka and Graf, 1978, https://doi.org/10.1037/0278-7393.4.6.592). Each item should progress from recognition to production.

### Typing: flick input vs romaji

Research on learner kana input is thin. Romaji input on a QWERTY keyboard (typing "ka" to get か) lets learners type immediately but keeps romaji as a crutch, and the IME silently corrects some errors. Flick input on a phone kana keyboard (the default for most Japanese smartphone users) requires knowing the gojuon grid, which itself reinforces row structure. A reasonable design is in-app tile or custom kana keypad answers for early lessons, with flick input introduced as optional later practice. Avoid relying on the OS IME during tests, since its autocomplete can supply answers.

## 3. Grammar sequencing

Mainstream curricula (Genki; Minna no Nihongo, 3A Corporation, 2nd ed., 2012; Japan Foundation Marugoto, https://www.marugoto.org/) converge on roughly this order:

1. X は Y です, questions with か, の for possession, じゃないです / ではありません.
2. Polite verbs: ます, ません, ました, ませんでした; particles を, に, で, へ, と, も.
3. い and な adjectives in non-past, past, and negative.
4. あります / います (existence and possession), が vs は in simple contexts.
5. ましょう, ませんか (invitations), たい (want to).
6. て-form: requests (てください), sequences, ている (ongoing action and resulting state).
7. Plain forms (だ, dictionary form, ない, た) and their use in casual speech.
8. つもり, 予定, たことがある, and the potential form (られる, える).

### How Japanese maps English distinctions

Japanese has two tenses: non-past and past. Reference: Makino and Tsutsui (1986), A Dictionary of Basic Japanese Grammar, The Japan Times.

* "I have / I eat" vs "I will have / I'll eat": both are non-past. 食べます means "I eat (habitually)" or "I will eat". Context and time words (あした, まいにち) disambiguate. For possession, "I have a car" is 車があります or 車を持っています.
* "I'm going to have (eat)": usually plain non-past 食べます. For a personal intention, 食べるつもりです ("I intend to eat"). For a fixed plan or schedule, 食べる予定です ("it is scheduled that I eat").
* "I had / I ate" vs "I did have / I did eat": both are 食べました. Japanese has no auxiliary "did" for emphasis. Emphasis or explanation comes from のです (んです): 本当に食べたんです ("I really did eat it"), or from adverbs like ちゃんと or 本当に.
* のです / んです also explains a situation ("It's that..."): 頭が痛いんです ("I have a headache, you see").
* "I have eaten" (present perfect): 食べました, or もう食べました ("already ate"). たことがある covers "have ever done": 食べたことがあります.
* です vs だ: same copula, polite vs plain. Teach です first; introduce だ with plain forms.

## 4. Speaking practice

The output hypothesis holds that producing language forces learners to notice gaps that comprehension alone does not reveal (Swain, 1985, in Gass and Madden, eds., Input in Second Language Acquisition, Newbury House). Shadowing (repeating audio with a slight delay) improves listening and prosody, especially for lower-proficiency learners (Hamada, 2016, Language Teaching Research, https://doi.org/10.1177/1362168815597504; Foote and McDonough, 2017, https://doi.org/10.1075/jslp.3.1.02foo).

Pitch accent: perception training improves English speakers' identification of Tokyo Japanese accent patterns (Hirano-Cook, 2011, doctoral dissertation, University of Kansas). At beginner level, visual pitch contours and a "high/low" mark per mora are enough; the Online Japanese Accent Dictionary (OJAD, Minematsu et al., https://www.gavo.t.u-tokyo.ac.jp/ojad/) shows the approach. Mora timing (small っ, long vowels, ん) affects intelligibility more than pitch for beginners and should be prioritized.

### Browser speech recognition feasibility

The Web Speech API's SpeechRecognition interface (MDN, https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition; support table at https://caniuse.com/speech-recognition) is available as webkitSpeechRecognition in Chrome and in Safari 14.1 and later, and supports lang = "ja-JP".

* macOS Chrome: works; audio is sent to Google servers by default, so it needs a network connection and a privacy notice.
* macOS and iOS Safari: works through Apple's dictation service; on iOS, Siri and Dictation must be enabled, and all iOS browsers use WebKit, so behavior matches Safari.
* Firefox: not supported.

The recognizer is built for native speech and auto-corrects toward real words, so it is unreliable for judging pronunciation or pitch. Use it only as a lenient, skippable check.

## 5. Motivation and gamification

Gamification has a small-to-medium positive effect on learning on average (Sailer and Homner, 2020, https://doi.org/10.1007/s10648-019-09498-w), but specific elements matter. Immediate, task-focused corrective feedback is among the strongest influences on learning (Hattie and Timperley, 2007, https://doi.org/10.3102/003465430298487), while feedback directed at the self or comparison with others can harm performance (Kluger and DeNisi, 1996, https://doi.org/10.1037/0033-2909.119.2.254). Leaderboards and badges in a classroom study lowered intrinsic motivation and exam scores over time (Hanus and Fox, 2015, https://doi.org/10.1016/j.compedu.2014.08.019). Tangible, expected rewards for doing a task can undermine intrinsic motivation (Deci, Koestner and Ryan, 1999, https://doi.org/10.1037/0033-2909.125.6.627). Streaks support habit formation, but a broken streak sharply reduces re-engagement (Silverman and Barasch, 2023, Journal of Consumer Research), which argues for forgiving streak mechanics. Mastery learning, where learners must reach a threshold before advancing, has robust positive effects (Kulik, Kulik and Bangert-Drowns, 1990, https://doi.org/10.3102/00346543060002265; Bloom, 1984).

## 6. Scoring rubric (accuracy to grade 1 to 10)

Mastery studies typically use 80 to 90 percent as the advance threshold, and FSRS commonly targets 90 percent recall. Suggested mapping:

* 100%: 10
* 95 to 99%: 9
* 90 to 94%: 8 (mastered)
* 80 to 89%: 7 (pass)
* 70 to 79%: 6 (pass session, review needed)
* 60 to 69%: 5
* 50 to 59%: 4
* 40 to 49%: 3
* 25 to 39%: 2
* under 25%: 1

Production items may be weighted 1.5x relative to recognition items.

## Design implications

1. Schedule reviews with FSRS (target retention 0.9), not SM-2; seed new items with default parameters and fit per user after enough reviews.
2. Every session is retrieval-first: at most 3 to 5 new kana per session, the rest due reviews.
3. Never retire an item from testing after one correct answer; keep it in the spaced queue.
4. Show the correct answer immediately after every error, and re-ask the missed item later in the same session.
5. Progress each kana from recognition to production; tests must include production items.
6. Teach hiragana by gojuon row, then dakuten as a rule, then youon, small っ, and long vowels; then katakana in the same order plus ー and loanword combos.
7. Interleave confusable kana pairs on purpose once both are introduced; introduce kana in real words early.
8. Offer a picture mnemonic for each new kana, then fade it in later reviews.
9. Use an in-app kana keypad or tiles for answers; offer flick input as optional practice; avoid OS IME in tests.
10. Teach grammar in the order above, and state explicitly that non-past covers present and future; teach つもり (intention), 予定 (schedule), and のです (emphasis or explanation) as named contrasts.
11. Use shadowing with native audio and simple pitch contours; prioritize mora timing over pitch accent.
12. Treat Web Speech API ja-JP as optional, lenient, and skippable, with feature detection and a privacy note; never gate progress on it.
13. Gate chapter advancement on a chapter test score of 7 or higher (80%); scores of 6 or lower trigger a targeted review session.
14. Use forgiving streaks (freezes, repair), no public leaderboards, and feedback about the task rather than the person.
