# 昆虫植物図鑑（昆虫食草図鑑） - 開発ガイド（AIエージェント用メモリ）

このファイルは Claude Code（CLAUDE.md）と Codex（AGENTS.md → 本ファイルへのシンボリックリンク）が共有する開発ガイドです。編集は本ファイル（CLAUDE.md）に対して行うこと。

## プロジェクト概要
昆虫と食草（寄主植物）の関係を詳細に記録・表示するReactベースのWebアプリケーションです。日本の蛾・蝶・タマムシ・カミキリムシ・キクイムシ・ハムシ・アブラムシと植物の相互作用を可視化しています。

## 技術スタック
- **フロントエンド**: React, Vite, Tailwind CSS
- **デプロイ**: GitHub Pages（GitHub Actions。`main` への push で自動デプロイ）
- **データ**: CSV形式の昆虫・植物データベース
- **SEO**: 静的メタページ生成システム（日本語 + 英語）

## UX・情報設計の原則

- トップページは検索ファーストとし、検索ヒーローの中（検索窓の横）に昆虫／植物の切り替えタブを置き、ヒーローの直後に結果を置く。
- 既存の検索・タブ・フィルターと目的が重なるカードや入口を、検索と結果の間へ追加しない。
- `public/meta/` と `public/en/meta/` はSEO・検索流入・サイトマップ向けの静的ページであり、通常の主要導線へ昇格させない。
- 新しいショートカットが必要な場合は、静的な文字一覧ではなくSPAの検索・フィルター状態へ接続し、戻る操作と状態を保つ。
- ホームの導線を追加・変更する前に、既存機能との重複、デスクトップとモバイルの視覚階層、主結果が初期画面から押し出されないことを確認する。

## データフローの鉄則（最重要）

- **一次データ（ソース・オブ・トゥルース）は `normalized_data/*.csv`**（`insects.csv` / `hostplants.csv` / `general_notes.csv` / `plant_profiles.csv`）と `normalized_data/ylist-lite.json`。
- `public/insects.csv` / `public/hostplants.csv` / `public/general_notes.csv` は `npm run sync:public-insects` が `normalized_data/` からコピーする**同期成果物**。**`public/*.csv` を直接編集しないこと**（次のビルドで上書きされる）。
- `public/assets/data-lite/*.json`・`public/meta/`・`public/en/` などの生成物はGit管理外で、CI/デプロイが毎回再生成する。
- 詳細は `docs/data-structure.md`（構造）と `docs/data-management.md`（管理ポリシー）を参照。

## 重要なディレクトリ構造
```
/
├── normalized_data/           # ★一次データ（CSVはここを編集する）
│   ├── insects.csv           # 昆虫の実体（主キー: insect_id）
│   ├── hostplants.csv        # 昆虫×植物の関係行（record_id, insect_id）
│   ├── general_notes.csv     # 昆虫単位の備考（note_type別）
│   ├── plant_profiles.csv    # 植物プロフィール（『日本の野生植物』由来等）
│   └── ylist-lite.json       # YList由来の植物分類・別名索引（事実上の一次データ）
├── public/                    # 静的ファイル
│   ├── *.csv                 # normalized_data からの同期成果物（直接編集禁止）
│   ├── meta/                 # SEO用静的メタページ（生成物・Git管理外）
│   │                         #   plant/ moth/ butterfly/ beetle/
│   │                         #   longhornbeetle/ barkbeetle/ leafbeetle/ aphid/
│   ├── en/                   # 英語版メタページ（生成物・Git管理外）
│   ├── images/               # 画像（insects/ plants/ resized/）
│   └── sitemap*.xml          # 分割サイトマップ（generate-sitemap で再生成）
├── src/                       # Reactソースコード
│   ├── App.jsx                     # 経路ごとの画面の切り替えと、全画面に共通の枠
│   ├── *Explorer / *Detail / QuizPage.jsx  # 各画面の組み立て（計算・文章・取得は下のフォルダへ置く）
│   ├── components/                 # 画面の部品（network/＝関係図、quiz/＝クイズ、ui/＝共通の見た目）
│   ├── hooks/                      # 状態と副作用（URLの条件、読み込み、スクロール位置など）
│   ├── services/                   # データファイルの取得と、届いた分からの組み立て
│   └── utils/                      # 画面を持たない計算・判定・文章（node --test で直接試せる形にする）
├── scripts/                   # ビルド・監査スクリプト
│   ├── build-site.mjs              # ★ビルド手順の唯一の定義（npm run build・CI・デプロイ共通）
│   ├── generate-meta-pages.js      # メタページ生成（日本語）
│   ├── generate-meta-en-pages.mjs  # メタページ生成（英語）
│   ├── generate-sitemap-split.js   # 分割サイトマップ生成
│   ├── build-data-lite.mjs         # CSV→軽量JSON生成
│   ├── sync-public-insects-csv.mjs # normalized_data→public 同期
│   ├── validate-normalized.mjs     # 参照整合性検証
│   └── lib/                        # 共有ロジック（dataLiteBuilders 等）。ページ生成と後処理の入口には処理の流れだけを置く
│       ├── meta/                       # 静的ページの中身（ja/・en/ と、両方で使う部品・設定）
│       ├── postbuild/                  # dist の後処理（ルートシェル等）の中身。入口は postbuild-cleanup.mjs
│       └── distSmoke/                  # 公開物の検査の中身。入口は smoke-dist.mjs
├── docs/                      # データ構造・運用ドキュメント
├── tests/                     # node --test（依存パッケージ不要）
├── reports/                   # 監査レポート（多くはGit管理外）
└── dist/                      # ビルド出力
```

## データ形式
### CSVファイル
- 各昆虫種の詳細情報（学名、食草、観察記録等）
- 植物名は「植物名(科名)」形式で統一
- 備考欄には詳細な食草情報や生態情報
- IDは非連番（欠番は仕様）。ハムシの種IDは `species-H###` が正規（LB/CR系は統合済み）

## メタページ生成システム

### 植物名バリデーション
`scripts/lib/dataLiteBuilders.mjs` の `isValidPlantName` 関数（data-lite とメタページ生成が共用）が無効な植物名（説明文の断片、括弧の片割れ、「〜科が」等）をフィルタリングする。**正規表現の正はコード側**なので、パターンを変更・追加する場合は同関数を直接参照・編集すること（このファイルに正規表現をコピーして二重管理しない）。

過去の障害事例（広告プレビューでの404等）と対処は `docs/troubleshooting.md` を参照。

## ビルド・デプロイプロセス

### 開発コマンド
```bash
npm run dev          # 開発サーバー起動（predevが不足データを自動生成）
npm run build        # サイト全体のビルド（scripts/build-site.mjs。前処理〜dist の後処理まで一式）
npm run preview      # ビルド結果のプレビュー
npm test             # ユニットテスト（node --test tests/*.test.mjs）
npm run lint         # ESLint
```

### ビルド手順（`scripts/build-site.mjs` が唯一の定義）
`npm run build`・PRチェック（`ci.yml`）・本番公開（`deploy.yml`）はすべて `scripts/build-site.mjs` を呼ぶ。
工程の追加・並べ替えはこのファイルだけを直すこと（ワークフローや package.json に個別の工程を並べない。`tests/build-site.test.mjs` が検査する）。
順番: 参照整合性検証 → CSV同期 → 植物画像索引 → 昆虫画像索引 → 写真の縮小版 → data-lite → メタページ（日本語 + 英語）→ vite → サイトマップ → dist の後処理（`.nojekyll` もここで作る）。
終了時に工程ごとの所要時間を表示する。

- メタページ（`npm run generate-meta:all`）は日本語・英語とも1回ずつ生成する。日本語ページの英語版リンク（hreflang="en"）は英語ページの有無で決まるため、
  日本語の生成（`--defer-en-alternates`）では目印だけ置き、英語の生成後に `scripts/apply-meta-en-alternates.mjs` が置き換える（仕組みは `scripts/lib/metaEnglishAlternates.mjs`）。
- ビルドの前後のチェックは別コマンド: `npm run check:source`（lint・テスト・参照整合性）、`npm run check:dist`（dist の監査）、
  `npm run check:browser`（`scripts/smoke-browser.mjs`。dist を実際のブラウザで開き、主要8画面をスマホ・PCで確認。PRチェックで実行）。
  主要な画面や表示確認の文字を変えたら `scripts/smoke-browser.mjs` の `PAGES` も合わせて直す。
  `seo: true` の画面は、JavaScript 実行後の title・説明文・canonical・hreflang・robots・構造化データが静的HTMLと同じかも確かめる。
- 静的HTML（ルートシェル・メタページ・index.html）の head が SEO の正。Google は JavaScript 実行後のページを登録に使うため、
  アプリは同じページを表示している間は head を書き換えない（`src/utils/prerenderedHead.js`。`useSeoMeta`・構造化データ・robots がこれに従う）。
  アプリ内のリンクで別のページへ移った後だけ、アプリが head を更新する。植物ページも、静的ページがある名前は
  アプリ側で YList の別名扱いにして別の植物へ移動したり（`src/utils/plantClassification.js` の `hasStaticPage`）、
  canonical を変えたり（`HostPlantDetail.jsx` の `seoPlantName`）しない。
- 起動直後に読むデータ（manifest・トップの最初の48件）は、vite のプラグイン（`scripts/lib/earlyRouteResources.mjs`）が index.html で先読みさせる
  （最初の48件はトップ専用なので、他のページからは postbuild が外す）。トップ・一覧ページの画面の JS は、HTML で先読みすると
  最初の描画と取り合うため、アプリの起動時に読み始める（`src/App.jsx` の `prefetchExplorerRoute`）。
- 写真の縮小版: 昆虫は WebP だけを作る（SNS共有用の既定画像の JPEG だけ例外。`scripts/lib/imageAssetConstants.mjs` の `RETAINED_INSECT_JPEGS`）。
  本番公開では `actions/cache` で `.cache/`（縮小版の保管場所と元画像の指紋。Git管理外）を持ち越し、元画像が変わらない限り作り直さない。
  同じファイル名で差し替えた元画像は、指紋の食い違いで検出して作り直す。
- PRチェックと手元のビルドで縮小版づくりを省くときは `SKIP_RESPONSIVE_IMAGES=1`。

### デプロイ
- `main` ブランチへの push で GitHub Actions（`.github/workflows/deploy.yml`）が自動デプロイする。
- `npm run deploy` はローカルからはデプロイしない（案内メッセージを表示するだけ）。
- 公開ワークフローは概ね「check:source → 縮小版キャッシュの復元 → npm run build → check:dist → アップロード」。

## 保管用スクリプト
`scripts/_archive/` は過去に一度だけ実行したデータ移行スクリプトの置き場（再実行は想定しない）。目的の一覧は同フォルダの README を参照。

## データメンテナンス

### CSVデータの更新手順
定型手順は `/csv-data-update` スキル（`.claude/skills/csv-data-update/SKILL.md`）を参照。
要点: `normalized_data/*.csv` を編集 → `validate-normalized` → `audit:csv-quality` → `npm test` → `main` へ push で自動デプロイ。

### 植物名の正規化
- 重複データの統合（例：「オニグルミ」→「オニグルミ(クルミ科)」）
- エイリアス作成で検索性向上
- 無効な植物名の除外

## SEO対策

### メタページ機能
- 各植物・昆虫に個別の静的HTMLページ（`public/meta/{type}/{insect_id}.html`、英語版は `public/en/`）
- 構造化データ（JSON-LD）によるリッチスニペット対応
- Open Graph/Twitter Card対応
- 適切なcanonical URL設定（別名やID違いのURLのルートシェルは、種の静的ページが宣言する正規URLを canonical にする）
- ルートシェル（`/{type}/{名前}/`）の `#root` には、アプリの個別ページ（MothDetail / HostPlantDetail）をビルド時に描いたHTMLを、JavaScript 前の表示用に載せる。
  メタページから写すのは head の値と、記録・出典の部分（`<noscript>`）だけ（`scripts/lib/postbuild/profileMarkup.mjs`）
  - アプリは起動時にこの本文の写しを取り、データや画面のJSを待つ間はスケルトンの代わりに写しを main の先頭に出し続ける（`src/utils/prerenderedSnapshot.js`・`src/components/PrerenderedSnapshot.jsx`。待つ間のスケルトンは写しが無いときだけ `RouteLoadingFallback` が出す）。
    アプリの画面を描いたら、静的ページ用のスタイルシート（`meta-styles.css`）は描画の前に外し（残すと見た目が崩れ、描画後に外すと画面がずれる。`check:browser` が確かめる）、
    写しは CSS（`index.css` の `data-route-page`）ですぐ隠してから描画の後に片付ける（`src/hooks/useReleasePrerenderedSnapshot.js`。描画前に片付けると植物ページで重いスタイル再計算が起きる）。
  - 個別ページを直接開いたときは、画面のJS（MothDetail / HostPlantDetail）も起動直後に読み始める（`src/App.jsx` の `prefetchDetailRoute`）。

### サイトマップ
- 植物、蛾、蝶、タマムシ、カミキリムシ、キクイムシ、ハムシ、アブラムシ別 + 英語版（`sitemap-en-*.xml`）の分割サイトマップ
- インデックスは `public/sitemap.xml`
- 手書きの静的ページ: `public/sitemap.html`（名前から探す）と `public/privacy.html`（サイトについて・免責・写真・プライバシーポリシー・誤りの報告先）。後者はフッターと個別ページの「誤りを報告」からリンクする（報告先のURLは `src/utils/siteContact.js`）
- lastmod は「そのページの内容が実際に変わった日」。本文の指紋を前回公開時の記録（公開サイトの `sitemap-lastmod.json`）と比べ、
  同じなら前回の日付、違えば今日にする（`scripts/lib/sitemapLastmod.mjs`。読み込み元は `SITEMAP_LASTMOD_SOURCE` で変更可）。
  記録を読めないときは全ページを初回の日付（`INITIAL_SITEMAP_LASTMOD`）にし、「今日更新」を一斉に出さない。`audit:seo` が記録と sitemap の一致を確かめる。

## データ品質監査（CSV）

`scripts/audit-csv-quality.mjs`（`npm run audit:csv-quality`）で
`insects.csv`/`hostplants.csv`/`general_notes.csv`/`plant_profiles.csv` を全量走査し、
表記ゆれ・重複・無効植物名・科名不整合・非植物キー・参照整合性を検出する。
判定基準はサイト表示ロジック（`scripts/lib/dataLiteBuilders.mjs`）と YList を再利用するため、
監査結果とサイトの実表示が一致する。依存パッケージ不要（RFC4180パーサは `scripts/lib/csvQuality.mjs`）。

```bash
npm run audit:csv-quality              # 監査（読み取り専用）→ reports/csv-quality-audit.md, reports/csv-quality/*.csv, reports/csv-quality-findings.json
node scripts/audit-csv-quality.mjs --fix  # 高信頼の決定的修正を適用（reports/csv-quality/fix-decisions.json を反映）
```

- `--fix` は **表示不変（サイト出力を変えない）修正のみ** を自動適用する:
  科名のYList権威値への整列（サイトは元々YListで科名を上書き表示）、括弧注記の正規化
  （`normalizePlantNameLite` が元々除去）、説明的接頭辞の除去、検証済みの手動裁定（`fix-decisions.json`）。
- 判断を要する残件は `reports/csv-quality-fixes.md` に提案として整理する。
- 回帰テスト: `tests/csv-quality-regression.test.mjs`（既知障害の再発防止・科名整合・参照整合・public/normalized同期を固定、依存パッケージ不要）。
- CSVデータ更新後は `npm run audit:csv-quality` を実行し、新たな不整合が入っていないか確認すること。

## トラブルシューティング

よくある問題（植物ページ未生成・ビルド/デプロイ失敗・devサーバーへのCSV反映等）の対処は `docs/troubleshooting.md` を参照。

## エージェント設定（.claude/）

- `.claude/settings.json`: 共有設定。SessionStartフック（Webセッションで `npm install` を自動実行）と、開発コマンドの許可リストを定義。
- `.claude/hooks/session-start.sh`: Web（リモート）セッション専用の依存導入フック。ローカルでは何もしない。
- `.claude/skills/csv-data-update/`: CSVデータ更新の定型ワークフロースキル（`/csv-data-update` で呼び出し可能）。
- `.claude/settings.local.json`: 個人設定（Git管理外）。共有すべき設定は `settings.json` へ。

## 言語設定
- **UI言語**: 日本語
- **データ**: 日本語（学名は英語・ラテン語）
- **出力**: 全て日本語での説明・エラーメッセージ
