export function areSuggestionsCurrent({ localValue, value, suggestionQuery, composing = false }) {
  return !composing
    && typeof suggestionQuery === 'string'
    && typeof localValue === 'string'
    && localValue.trim().length > 0
    && localValue === value
    && localValue === suggestionQuery;
}

export function canSelectSuggestion({ suggestion, visibleItems, localValue, value, suggestionQuery, composing = false, inputValue }) {
  return areSuggestionsCurrent({ localValue, value, suggestionQuery, composing })
    && inputValue === localValue
    && Array.isArray(visibleItems)
    && visibleItems.includes(suggestion);
}
