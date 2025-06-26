# Mid-Mapping - VPay店舗管理システム

VPayの店舗管理データを取得・処理するためのPlaywrightベースの自動化ツール。

## 機能

- VPayへの自動ログイン（reCAPTCHA対応）
- 店舗一覧ページへのアクセス
- 表示件数の自動設定（500件）
- 店舗テーブルからのリンク情報抽出
- 抽出データのJSON形式での保存
- スクリーンショット保存機能

## セットアップ

### 1. 依存関係のインストール

```bash
npm install
npx playwright install
```

### 2. 環境変数の設定

`.env`ファイルを作成し、VPayの認証情報を設定：

```bash
cp .env.example .env
```

`.env`ファイルを編集：
```env
# VPay認証情報（必須）
VPAY_LOGIN_ID=あなたのログインID
VPAY_LOGIN_PASSWORD=あなたのパスワード

# ブラウザ設定
HEADLESS=true  # false にするとブラウザが表示される
```

## 使用方法

### メインプログラムの実行

```bash
# ヘッドレスモード（デフォルト）
npm start
# または
npm run vpay

# ブラウザを表示して実行（デバッグ用）
npm run vpay:show
# または
node src/main.js --show
```

### 開発モード（ファイル監視）

```bash
npm run dev
```

### サンプルの実行

```bash
# 基本的なスクレイピング例
node src/examples/basic-scraping.js

# フォーム送信の例
node src/examples/form-submission.js

# VPayログインの例
node src/examples/vpay-login-example.js

# 店舗情報抽出の例
node src/examples/vpay-extract-stores.js
```

## プロジェクト構成

```
mid-mapping/
├── src/
│   ├── main.js              # メイン実行ファイル
│   ├── index.js             # エントリポイント
│   ├── scraper.js           # WebScraperクラス
│   ├── vpay/                # VPay関連機能
│   │   ├── login.js         # ログイン機能
│   │   ├── store-list.js    # 店舗一覧アクセス機能
│   │   ├── store-table-extractor.js  # テーブル情報抽出機能
│   │   └── README.md        # VPay機能の説明
│   └── examples/            # 使用例
├── config/
│   └── browser.js           # ブラウザ設定
├── utils/
│   ├── helpers.js           # ユーティリティ関数
│   └── screenshot.js        # スクリーンショット機能
├── reference/               # 参考実装（他プロジェクト）
├── .env.example            # 環境変数のテンプレート
├── .gitignore              # Git除外設定
├── package.json            # プロジェクト設定
├── CLAUDE.md               # Claude Code用ガイド
└── README.md               # このファイル
```

## トラブルシューティング

### ログインできない場合

1. **環境変数の確認**
   - `.env`ファイルが存在するか確認
   - `VPAY_LOGIN_ID`と`VPAY_LOGIN_PASSWORD`が正しく設定されているか確認

2. **reCAPTCHAが表示される場合**
   - `npm run vpay:show`でブラウザを表示して実行
   - 手動でreCAPTCHAを解決

3. **セレクタが見つからない場合**
   - VPayのUIが変更された可能性があります
   - `src/vpay/login.js`や`src/vpay/store-list.js`のセレクタを更新

### デバッグ方法

1. ブラウザを表示して実行：
   ```bash
   npm run vpay:show
   ```

2. スクリーンショットを確認：
   - `screenshots/`ディレクトリ内の画像を確認
   - エラー時は`vpay-store-list-error.png`が保存される

3. 環境変数の確認：
   ```bash
   node -e "console.log(process.env.VPAY_LOGIN_ID ? 'ID設定済み' : 'ID未設定')"
   ```

## 注意事項

- ブラウザインスタンスは必ず適切にクローズしてください（メモリリーク防止）
- 本番環境では`HEADLESS=true`を推奨
- `.env`ファイルは絶対にGitにコミットしないでください
- 頻繁なアクセスは避け、適切な間隔を空けてください

## ライセンス

ISC