# CLAUDE.md

このファイルは、このリポジトリでコードを扱う際のClaude Code (claude.ai/code) への指針を提供します。

## プロジェクト概要

PlaywrightベースのWebスクレイピング・ブラウザ自動化プロジェクトで、Node.jsとESモジュールを使用しています。再利用可能な`WebScraper`クラスを提供し、リトライロジック、スクリーンショット機能、複数ブラウザのサポートが組み込まれています。

## よく使うコマンド

```bash
# 依存関係とPlaywrightブラウザのインストール
npm install
npx playwright install

# サンプルスクリプトの実行
node src/examples/basic-scraping.js
node src/examples/form-submission.js

# 開発モード（ファイル監視付き）
npm run dev

# メインアプリケーションの起動
npm start
```

## アーキテクチャ

### コアコンポーネント

1. **WebScraperクラス** (`src/scraper.js`)
   - ブラウザのライフサイクルを管理し、スクレイピングメソッドを提供するメインクラス
   - ブラウザ起動とコンテキスト設定の初期化オプションをサポート
   - メソッド: `init()`, `navigate()`, `scrapeText()`, `scrapeAllText()`, `scrapeTable()`, `screenshot()`, `fillForm()`, `click()`, `close()`
   - ナビゲーション時に指数バックオフによるリトライロジックを使用

2. **ブラウザ設定** (`config/browser.js`)
   - `launchBrowser()`: 環境変数に基づいてブラウザタイプ（chromium/firefox/webkit）を選択
   - `getBrowserConfig()`: タイムアウト、ビューポート、ユーザーエージェント設定を返す
   - 環境変数から設定を読み込む

3. **ユーティリティ**
   - `utils/helpers.js`: `delay()`, `retryWithBackoff()`, `sanitizeFilename()`関数を含む
   - `utils/screenshot.js`: 自動ディレクトリ作成機能付きスクリーンショット保存を処理
   - 注意: `sanitizeFilename()`はファイル名をサニタイズしながら拡張子を保持

## 重要な注意事項

- プロジェクトはESモジュールを使用（package.jsonで`"type": "module"`）
- すべてのインポートには`.js`拡張子を含める必要がある
- スクリーンショットは`SCREENSHOT_DIR`環境変数で指定されたディレクトリに保存（デフォルト: `./screenshots`）
- スクレイパーはナビゲーション時に自動的にネットワークアイドルを待機
- メモリリークを防ぐため、ブラウザインスタンスは`scraper.close()`で適切にクローズする必要がある

## 環境設定

`.env.example`から`.env`ファイルを作成。主要な変数:
- `HEADLESS`: 開発中にブラウザを表示するには`false`に設定
- `BROWSER`: `chromium`、`firefox`、`webkit`から選択
- `DEFAULT_TIMEOUT`と`NAVIGATION_TIMEOUT`: サイトの応答性に基づいて調整

## リファレンスフォルダ
- `/reference`ディレクトリは、他のプロジェクトで作成されたファイルが格納されている
- 実装内容が参考になる（使用されているライブラリなどは異なるので、そこは注意）
- `/reference`ディレクトリ内のファイルで使用されているライブラリをインストールする必要はない