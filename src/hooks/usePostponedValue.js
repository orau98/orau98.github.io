import { startTransition, useEffect, useState } from 'react';

/**
 * 重い描画を後回しにするための値。最初は initialValue、値が変わったときは前の値のまま先に描き、
 * 新しい値での描画は、操作を妨げない後回しの描画（transition）に回す。
 * 戻り値が渡した値と同じ（===）なら、後回しの描画まで済んでいる。
 *
 * React の useDeferredValue と同じ使い方。React 19.1 の useDeferredValue は、ブラウザの「戻る」の
 * 処理の中で後回しを際限なく繰り返し、ページが固まることがあるため使わない（一覧へ戻る操作の約14回に1回。
 * 19.2.0 で修正された facebook/react#32821）。React を 19.2 以上に上げたら useDeferredValue に戻せる。
 */
export default function usePostponedValue(value, initialValue = value) {
  const [shown, setShown] = useState(() => initialValue);

  useEffect(() => {
    // 「戻る」の処理の中で予約すると、React がその場で（画面を出す前に）描いてしまうことがある。
    // 先に出す軽い画面が遅れないよう、次のタスクで予約する
    const timerId = setTimeout(() => {
      startTransition(() => setShown(() => value));
    }, 0);
    return () => clearTimeout(timerId);
  }, [value]);

  return shown;
}
