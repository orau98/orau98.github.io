import { useCallback, useEffect, useState } from 'react';
import logger from '../utils/logger';

/**
 * 画面の明暗テーマ。利用者が切り替えるまではOSの設定に従う。
 * 起動前のちらつきを防ぐ index.html のスクリプトも同じ規則で初期値を決めている。
 */
export default function useThemePreference() {
  const [theme, setResolvedTheme] = useState(() => {
    try {
      // 1. 保存された設定があればそれを使用
      const saved = localStorage.getItem('theme');
      if (saved) return saved;
      // 2. OS設定を確認
      if (typeof window !== 'undefined' && window.matchMedia) {
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      }
      return 'light';
    } catch {
      return 'light';
    }
  });
  // OS由来の初期値と手動指定を区別し、明示的な切り替えだけを永続化する。
  const setTheme = useCallback((nextTheme) => {
    try {
      localStorage.setItem('theme', nextTheme);
    } catch (error) {
      logger.debug('Theme preference storage error (harmless):', error);
    }
    setResolvedTheme(nextTheme);
  }, []);

  useEffect(() => {
    try {
      if (theme === 'dark') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      // index.html のFOUC防止スクリプトが設定したインラインcolor-schemeを追従させる
      document.documentElement.style.colorScheme = theme === 'dark' ? 'dark' : 'light';
    } catch (error) {
      logger.debug('Theme change error (harmless):', error);
    }
  }, [theme]);

  // OS設定変更の監視（ユーザーが手動設定していない場合のみ）
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e) => {
      try {
        // 手動設定がない場合のみOS設定に追従
        const saved = localStorage.getItem('theme');
        if (!saved) {
          setResolvedTheme(e.matches ? 'dark' : 'light');
        }
      } catch {}
    };

    // 新しいイベントリスナーAPI（Safari 14+対応）
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
    // 古いAPI（Safari 13以前）
    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  return { theme, setTheme };
}
