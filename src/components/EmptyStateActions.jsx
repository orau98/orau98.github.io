/**
 * 検索結果が0件のときの解除ボタン（昆虫・植物の一覧で共通）。
 * 押した結果が同じになるボタンは並べず1つにし、条件が重なっているときだけ「すべて」と個別の解除を分けて出す。
 *  - hasFilters: 「フィルター解除」で外れる条件があるか
 *  - hasGroup: 昆虫のグループを選んでいるか（「フィルター解除」では外れない）
 */
export default function EmptyStateActions({
  hasSearch = false, hasFilters = false, hasGroup = false, labels, onResetAll, onClearSearch, onClearFilters,
}) {
  const conditionCount = [hasSearch, hasFilters, hasGroup].filter(Boolean).length;
  if (conditionCount === 0) return null;
  const actions = [
    (conditionCount > 1 || hasGroup) && [labels.resetAll, onResetAll],
    hasSearch && [conditionCount > 1 ? labels.searchOnlyClear : labels.clearSearch, onClearSearch],
    hasFilters && !hasSearch && [labels.clearFilters, onClearFilters],
  ].filter(Boolean);

  return (
    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
      {actions.map(([label, onClick]) => (
        <button key={label} type="button" onClick={onClick} className="ui-btn ui-btn-secondary">
          {label}
        </button>
      ))}
    </div>
  );
}
