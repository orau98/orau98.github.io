import { Link } from 'react-router-dom';
import { isEnglishLocale, localizePath } from '../utils/locale';

/** 昆虫ページで、URLに当たる種がないときの案内 */
const InsectNotFound = ({ locale }) => {
  const isEnglish = isEnglishLocale(locale);
  return (
    <div data-route-page className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 flex items-center justify-center">
      <div className="text-center p-8">
        <div className="w-20 h-20 mx-auto mb-6 bg-blue-400 rounded-full flex items-center justify-center">
          <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-2">
          {isEnglish ? 'Insect not found' : '昆虫が見つかりません'}
        </h1>
        <p className="text-slate-600 dark:text-slate-400 mb-6">
          {isEnglish
            ? 'No insect matched the requested path.'
            : '指定されたIDの昆虫は存在しません。'}
        </p>
        <Link
          to={localizePath('/?tab=insects', locale)}
          className="inline-flex items-center px-6 py-3 bg-blue-500 text-white font-medium rounded-xl hover:bg-blue-600 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-105"
        >
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          {isEnglish ? 'Back to list' : 'リストに戻る'}
        </Link>
      </div>
    </div>
  );
};

export default InsectNotFound;
