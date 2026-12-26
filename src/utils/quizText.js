// クイズの画面に出す文言（日本語・英語）と、結果の要約文。
import { DEFAULT_QUIZ_LENGTH, QUIZ_MODES } from './quiz.js';

export const modeLabels = {
  ja: {
    [QUIZ_MODES.INSECT_TO_PLANT]: '昆虫→食草',
    [QUIZ_MODES.PLANT_TO_INSECT]: '食草→昆虫',
  },
  en: {
    [QUIZ_MODES.INSECT_TO_PLANT]: 'Insect to host plant',
    [QUIZ_MODES.PLANT_TO_INSECT]: 'Host plant to insect',
  },
};

export const labelsFor = (isEnglish) => ({
  today: isEnglish ? "Today's 10" : '今日の10問',
  todayLead: isEnglish ? 'Start with the next useful set. Review appears only when it is due.' : '次に覚えるべき10問だけを出します。復習は必要な時だけ混ざります。',
  settings: isEnglish ? 'Question settings' : '出題設定',
  reviewDue: isEnglish ? 'Due now' : '今日の復習',
  stageChoose: isEnglish ? 'Choose one answer' : '1つ選択',
  stageCheck: isEnglish ? 'Check the link' : '答え合わせ',
  start: isEnglish ? 'Start 10 questions' : '10問を始める',
  starting: isEnglish ? 'Preparing the first question...' : '最初の問題を準備中…',
  startStages: {
    images: isEnglish ? 'Checking photo indexes...' : '写真索引を確認中…',
    questions: isEnglish ? 'Selecting today’s questions...' : '今日の10問を選定中…',
  },
  nextSession: isEnglish ? 'Next useful 10' : '次の10問へ',
  next: isEnglish ? 'Next question' : '次の問題',
  result: isEnglish ? 'Session result' : '結果',
  score: isEnglish ? 'Score' : '正答',
  streak: isEnglish ? 'Streak' : '連続正解',
  best: isEnglish ? 'Best' : '自己ベスト',
  review: isEnglish ? 'Review list' : '復習候補',
  noReview: isEnglish ? 'No missed questions this round.' : '今回の復習候補はありません。',
  weakPoints: isEnglish ? 'Next focus' : '次に覚えるポイント',
  noWeakPoints: isEnglish ? 'No weak point stood out in this round.' : 'この回で目立った弱点はありません。',
  reviewTop: isEnglish ? 'Review these first' : 'まず復習する3問',
  correct: isEnglish ? 'Correct' : '正解',
  incorrect: isEnglish ? 'Incorrect' : '不正解',
  options: isEnglish ? 'Answer choices' : '選択肢',
  comparePhotos: isEnglish ? 'Photo comparison' : '写真で確認',
  loading: isEnglish ? 'Preparing quiz data...' : 'クイズデータを準備しています…',
  notReady: isEnglish
    ? 'Quiz data is still loading. Please try again in a moment.'
    : 'クイズに使うデータを読み込み中です。少し待ってから始めてください。',
  startFailed: isEnglish
    ? 'Questions could not be prepared. Please reload the page and try again.'
    : '問題を準備できませんでした。ページを再読み込みしてから、もう一度お試しください。',
  halfway: isEnglish ? 'Halfway. Keep the rhythm.' : '半分到達。いいテンポです。',
  finish: isEnglish ? 'Last question complete.' : '10問完了です。',
  keyboard: isEnglish ? 'Keys 1-4 answer, Enter advances.' : '1〜4で回答、Enterで次へ進めます。',
  mode: isEnglish ? 'Mode' : 'モード',
  style: isEnglish ? 'Style' : '表示',
  level: isEnglish ? 'Level' : '難しさ',
  beginnerLevel: isEnglish ? 'Beginner' : '初級',
  standardLevel: isEnglish ? 'Standard' : '標準',
  beginnerLevelDesc: isEnglish
    ? 'Familiar species only: insects with photos and widely used plants. Wrong choices come from other families.'
    : '写真のある身近な昆虫と、よく知られた植物だけを出します。誤答は別の科から選びます。',
  standardLevelDesc: isEnglish
    ? 'All species. Wrong choices include close relatives.'
    : 'すべての種から出します。近い仲間も選択肢に入ります。',
  guidedStyle: isEnglish ? 'Guided' : '標準',
  photoStyle: isEnglish ? 'Photo ID' : '写真識別',
  guidedStyleDesc: isEnglish ? 'Balanced photo and text practice.' : '写真と文字をバランスよく確認します。',
  photoStyleDesc: isEnglish ? 'Larger photos and shorter choices for visual identification.' : '写真を大きく見せ、候補を短く並べます。',
  session: isEnglish ? 'Session' : 'セッション',
  insectPrompt: isEnglish ? 'Choose the larval host plant.' : 'この昆虫の幼虫食草を選んでください。',
  plantPrompt: isEnglish ? 'Choose the insect linked to this host plant.' : 'この植物を食草にする昆虫を選んでください。',
  openInsect: isEnglish ? 'Open insect page (new tab)' : '昆虫ページへ（別タブ）',
  openPlant: isEnglish ? 'Open plant page (new tab)' : '植物ページへ（別タブ）',
  home: isEnglish ? 'Back to explorer' : '図鑑へ戻る',
  focused: isEnglish ? 'Focused from detail page' : '詳細ページから優先出題',
});

export const summarizeBest = (best, isEnglish) => {
  const score = Number(best?.score || 0);
  const streak = Number(best?.bestStreak || 0);
  return isEnglish
    ? `${score}/${DEFAULT_QUIZ_LENGTH}, streak ${streak}`
    : `${DEFAULT_QUIZ_LENGTH}問中${score}問・連続${streak}問`;
};

const getPlantRankLabel = (rank, isEnglish) => {
  const labels = {
    species: isEnglish ? 'species-level plant' : '種レベルの植物',
    genus: isEnglish ? 'genus-level plant' : '属レベルの植物',
    family: isEnglish ? 'plant family' : '科レベルの植物',
    group: isEnglish ? 'plant group' : '植物グループ',
  };
  return labels[rank] || (isEnglish ? 'host plant' : '食草');
};

const getInsectFamily = (insect = {}) =>
  insect.classification?.familyJapanese || insect.classification?.family || insect.family || '';

const countBy = (items, getKey) => {
  const map = new Map();
  items.forEach((item) => {
    const key = getKey(item);
    if (!key) return;
    map.set(key, (map.get(key) || 0) + 1);
  });
  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'))
    .map(([label, count]) => ({ label, count }));
};

export const buildWeaknessItems = (missedAnswers, isEnglish) => {
  const plantFamilies = countBy(
    missedAnswers,
    (answer) => answer.question?.explanation?.plant?.family || answer.question?.options?.find((option) => option.id === answer.correctOptionId)?.family,
  );
  const insectFamilies = countBy(
    missedAnswers,
    (answer) => getInsectFamily(answer.question?.explanation?.insect),
  );
  const ranks = countBy(
    missedAnswers,
    (answer) => getPlantRankLabel(answer.question?.explanation?.plant?.taxonRank, isEnglish),
  );
  return [
    ...plantFamilies.slice(0, 1).map((item) => ({
      ...item,
      label: isEnglish ? `Host plants in ${item.label}` : `${item.label}の食草`,
    })),
    ...insectFamilies.slice(0, 1).map((item) => ({
      ...item,
      label: isEnglish ? `Insects in ${item.label}` : `${item.label}の昆虫`,
    })),
    ...ranks.slice(0, 1),
  ].slice(0, 3);
};
