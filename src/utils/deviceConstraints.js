import logger from './logger.js';

// 通信量の節約設定・低速回線・メモリの少ない端末では、全データの保存のような重い処理を見送る
export const shouldDeferHeavyWork = () => {
  try {
    if (typeof navigator === 'undefined') return false;
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    const saveData = connection?.saveData;
    const effectiveType = connection?.effectiveType || '';
    const isSlowNetwork = /^(slow-2g|2g)$/i.test(effectiveType);
    const lowMemory = typeof navigator.deviceMemory === 'number' && navigator.deviceMemory <= 2;
    return Boolean(saveData || isSlowNetwork || lowMemory);
  } catch (error) {
    logger.debug('shouldDeferHeavyWork fallback due to error:', error);
    return false;
  }
};
