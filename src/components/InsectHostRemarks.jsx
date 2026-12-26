import { Link, useLocation } from 'react-router-dom';
import SourceCitation from './ui/SourceCitation';
import { extractEmergenceTime } from '../utils/emergenceTimeUtils';
import { getLegacyHostNotes, getRemainingHostNote } from '../utils/insectHostNotes.js';
import { isEnglishLocale } from '../utils/locale';
import { makeDetailLinkState } from '../utils/navState';
import { buildPlantPath } from '../utils/siteTaxonomy';

/**
 * 昆虫ページの食草欄の下に続ける備考と出典。
 * 同じ文を重ねて出さないよう、出した備考を記録しながら上から順に描く。
 * 今のデータにある備考は notes だけで、hostPlantNotes・remarks・geographicalRemarks・source は旧形式のデータ用。
 */
const InsectHostRemarks = ({ moth, fallbackHostPlants, hostPlants, plantDetails, locale }) => {
  const location = useLocation();
  const isEnglish = isEnglishLocale(locale);
  const hostPlantNotes = getLegacyHostNotes(moth, fallbackHostPlants);
  const remainingNote = getRemainingHostNote(moth);
  const labels = {
    note: isEnglish ? 'Notes:' : '備考:',
    feedingHabit: isEnglish ? 'Feeding habit:' : '食性:',
    details: isEnglish ? 'Details:' : '詳細情報:',
    literatureHostPlants: isEnglish ? 'Host-plant record from literature:' : '食草情報（文献記録）:',
  };
  const translateFeedingHabit = (value = '') => {
    if (!isEnglish) return value;
    return ({
      単食性: 'Monophagous',
      広食性: 'Polyphagous',
      狭食性: 'Oligophagous',
    })[value] || value;
  };

  const displayedRemarks = new Set();
  const markRemarkAsDisplayed = (content) => {
    const normalized = typeof content === 'string' ? content.trim() : '';
    if (!normalized || displayedRemarks.has(normalized)) {
      return false;
    }
    displayedRemarks.add(normalized);
    return true;
  };

  // 文献記録などに現れる植物名が植物ページを持つ場合だけリンク先を返す
  // （辞書に無い名前・「不明」はリンクにしない）
  const resolveLinkablePlantName = (rawName) => {
    const name = String(rawName || '').trim();
    if (!name || name === '不明') return null;
    const withoutParens = name.replace(/[（(][^（()）]*[）)]/g, '').trim();
    const candidates = name === withoutParens ? [name] : [name, withoutParens];
    for (const candidate of candidates) {
      if (
        (hostPlants && Object.prototype.hasOwnProperty.call(hostPlants, candidate)) ||
        (plantDetails && Object.prototype.hasOwnProperty.call(plantDetails, candidate))
      ) {
        return candidate;
      }
    }
    return null;
  };

  return (
    <div className="px-4 pb-4">
      {/* 食草備考表示 */}
      {hostPlantNotes.length > 0 && (() => {
        const uniqueNotes = hostPlantNotes.filter(markRemarkAsDisplayed);
        if (uniqueNotes.length === 0) return null;

        return (
          <div className="mt-4 pt-4 border-t border-emerald-200/30 dark:border-emerald-700/30">
            <div className="flex flex-wrap gap-2">
              <span className="text-sm text-slate-600 dark:text-slate-400 font-medium">{labels.note}</span>
              {uniqueNotes.map((note, noteIndex) => (
                <span key={noteIndex} className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                  {note}
                </span>
              ))}
            </div>
          </div>
        );
      })()}

      {/* 地理的備考・生態学的特徴 - moth.remarksも考慮 */}
      {((moth.geographicalRemarks && typeof moth.geographicalRemarks === 'string' && moth.geographicalRemarks.trim()) ||
        (moth.remarks && typeof moth.remarks === 'string' && moth.remarks.trim() && moth.type === 'moth')) && (() => {
        // 重複チェック - 生態情報（単食性等）でない場合のみチェック
        // moth.remarksがある場合は優先して使用
        const remarksContent = (moth.type === 'moth' && moth.remarks && moth.remarks.trim()) ?
                              moth.remarks.trim() :
                              (moth.geographicalRemarks ? moth.geographicalRemarks.trim() : '');
        if (!remarksContent) return false;

        const isEcological = remarksContent.match(/^(単食性|広食性|狭食性)$/);

        if (!isEcological && !markRemarkAsDisplayed(remarksContent)) {
          return false; // 既に表示済みの場合はスキップ
        }

        return true;
      })() && (
        <div className="mt-4 pt-4 border-t border-emerald-200/30 dark:border-emerald-700/30">
          <div className="flex flex-wrap gap-2">
            {/* 生態学的特徴（単食性、広食性など）か地域情報かを判断 */}
            {(() => {
              // moth.remarksがある場合は優先して使用
              const displayRemarks = (moth.type === 'moth' && moth.remarks && moth.remarks.trim()) ?
                                    moth.remarks.trim() :
                                    (moth.geographicalRemarks ? moth.geographicalRemarks.trim() : '');

              if (displayRemarks.match(/^(単食性|広食性|狭食性)$/)) {
                return (
                  <>
                    <span className="text-sm text-slate-600 dark:text-slate-400 font-medium">{labels.feedingHabit}</span>
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300">
                      {translateFeedingHabit(displayRemarks)}
                    </span>
                  </>
                );
              } else if ((moth.name === 'ルリシジミ' || moth.japaneseName === 'ルリシジミ') && displayRemarks.includes('。')) {
                return (
                  <>
                    <span className="text-sm text-slate-600 dark:text-slate-400 font-medium">{labels.note}</span>
                    <div className="flex flex-col gap-2 mt-2 w-full">
                      {displayRemarks.split('。').filter(s => s.trim()).map((sentence, idx) => (
                        <div key={idx} className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300">
                          <span className="mr-2">•</span>
                          <span>{sentence.trim()}。</span>
                        </div>
                      ))}
                    </div>
                  </>
                );
              } else {
                return (
                  <>
                    <span className="text-sm text-slate-600 dark:text-slate-400 font-medium">{labels.note}</span>
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300">
                      {displayRemarks}
                    </span>
                  </>
                );
              }
            })()}
          </div>
        </div>
      )}

      {/* シンプルな備考表示 - 蛾とタマムシの場合（重複を避ける） */}
      {(() => {
        // geographicalRemarksと同じ内容の場合は表示しない（重複を避ける）
        return (moth.type === 'moth' || moth.type === 'beetle' || moth.type === 'longhornbeetle' || moth.type === 'barkbeetle') &&
               moth.remarks && moth.remarks.trim() &&
               !moth.remarks.includes('|') &&
               moth.remarks !== moth.geographicalRemarks;
      })() && (
        <div className="mt-4 pt-4 border-t border-emerald-200/30 dark:border-emerald-700/30">
          <div className="flex flex-wrap gap-2">
            <span className="text-sm text-slate-600 dark:text-slate-400 font-medium">{labels.note}</span>
            {(() => {
              // セミコロン(;)で区切られている場合は箇条書きにする
              if (moth.remarks.includes(';')) {
                const remarkItems = moth.remarks.split(';').map(item => item.trim()).filter(item => item);
                return (
                  <div className="flex-1 space-y-2">
                    {remarkItems.map((item, index) => (
                      <div key={index} className="flex items-start space-x-2">
                        <span className="text-orange-600 dark:text-orange-400 mt-0.5">•</span>
                        <span className="text-sm text-slate-700 dark:text-slate-300">
                          {item}
                        </span>
                      </div>
                    ))}
                  </div>
                );
              } else {
                return (
                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300">
                    {moth.remarks.trim()}
                  </span>
                );
              }
            })()}
          </div>
        </div>
      )}

      {/* 詳細備考情報（キリガデータ統合対応）。ルリシジミは除く */}
      {(moth.remarks && moth.remarks.includes('|') && !(moth.name === 'ルリシジミ' || moth.japaneseName === 'ルリシジミ')) && (
        <div className="mt-4 pt-4 border-t border-emerald-200/30 dark:border-emerald-700/30">
          <div className="space-y-2">
            <span className="text-sm text-slate-600 dark:text-slate-400 font-medium">{labels.details}</span>
            {moth.remarks.split(' | ').map((remark, remarkIndex) => {
              // 成虫発生時期を含む備考は除外
              const { notes: filteredRemark } = extractEmergenceTime(remark);
              if (!filteredRemark.trim()) return null;
              // 食草備考の場合 - 本来の食草情報として扱う
              if (remark.startsWith('食草: ')) {
                const content = remark.substring(3);
                // 食草データが空の場合、備考の食草情報を主要食草として表示
                // （hostPlantsが未定義/文字列のデータでもクラッシュしないよう配列判定を挟む）
                if (!Array.isArray(moth.hostPlants) || moth.hostPlants.length === 0) {
                  const foodPlants = content.split(/[、，,;；]/).map(p => p.trim()).filter(p => p.length > 0);
                  return (
                    <div key={remarkIndex} className="p-3 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg border border-emerald-200 dark:border-emerald-700/50">
                      <div className="flex items-start space-x-2">
                        <svg className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                        </svg>
                        <div>
                          <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300 mb-1">{labels.literatureHostPlants}</p>
                          <div className="flex flex-wrap gap-1">
                            {foodPlants.map((plant, plantIndex) => {
                              const linkTarget = resolveLinkablePlantName(plant);
                              return linkTarget ? (
                                <Link
                                  key={plantIndex}
                                  to={buildPlantPath(linkTarget, locale)}
                                  state={makeDetailLinkState(location)}
                                  className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-emerald-100 text-emerald-800 underline-offset-2 hover:underline hover:bg-emerald-200 dark:bg-emerald-900/50 dark:text-emerald-300 dark:hover:bg-emerald-900/70"
                                >
                                  {plant}
                                </Link>
                              ) : (
                                <span key={plantIndex} className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">
                                  {plant}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                }
                return (
                  <div key={remarkIndex} className="flex items-start space-x-2">
                    <svg className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                    </svg>
                    <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">{content}</p>
                  </div>
                );
              }
              // 発生時期の場合
              else if (remark.startsWith('発生時期: ')) {
                const content = remark.substring(5);
                return (
                  <div key={remarkIndex} className="flex items-start space-x-2">
                    <svg className="w-4 h-4 text-orange-600 dark:text-orange-400 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">{content}</p>
                  </div>
                );
              }
              // 旧備考の場合
              else if (remark.startsWith('旧備考: ')) {
                const content = remark.substring(4);
                return (
                  <div key={remarkIndex} className="flex items-start space-x-2">
                    <svg className="w-4 h-4 text-slate-500 dark:text-slate-400 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    {/* 和文にイタリックは適用しない(斜体の合成で読みにくくなる) */}
                    <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">{content}</p>
                  </div>
                );
              }
              // その他の備考
              else {
                return (
                  <div key={remarkIndex} className="flex items-start space-x-2">
                    <svg className="w-4 h-4 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <p className="text-sm text-slate-700 dark:text-slate-300">{remark}</p>
                  </div>
                );
              }
            })}
          </div>
        </div>
      )}

      {/* 成虫発生時期を除去した備考情報 */}
      {remainingNote && markRemarkAsDisplayed(remainingNote) && (
        <div className="mt-4 pt-4 border-t border-emerald-200/30 dark:border-emerald-700/30">
          <div className="flex items-start space-x-2">
            <svg className="w-4 h-4 text-slate-500 dark:text-slate-400 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div className="text-sm text-slate-600 dark:text-slate-300">
              <span className="font-medium">{labels.note}</span>{' '}
              {remainingNote}
            </div>
          </div>
        </div>
      )}

      {/* 出典情報（サイト共通の控えめ表記） */}
      {moth.source && (
        <div className="mt-4 pt-4 border-t border-emerald-200/30 dark:border-emerald-700/30">
          <SourceCitation sources={moth.source} isEnglish={isEnglish} collapsible />
        </div>
      )}
    </div>
  );
};

export default InsectHostRemarks;
