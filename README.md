# Mid-Mapping - VPay店舗管理システム

VPayの店舗管理データを取得・処理するためのPlaywrightベースの自動化ツール。

## 機能

### コア機能
- VPayへの自動ログイン（reCAPTCHA対応）
- **MIDと通貨の対応表自動作成**
- 店舗一覧ページへのアクセス（表示件数500件自動設定）
- 全ページ店舗情報抽出
- **決済情報の並列収集**（最大10タブ並列）
- **拡張CSV出力**（mid,store_id,store_name,store_status,brand,currency）

### データ処理
- 店舗テーブルからのリンク情報抽出
- VISA/MASTER/JCB決済情報の自動収集
- MID番号から通貨の自動判定
- ブランド別・通貨別統計情報の表示
- 抽出データのJSON/CSV形式での保存

### ユーティリティ
- スクリーンショット保存機能
- 処理再開機能（resume-index）
- バッチ制限機能（テスト用）
- 進捗表示とエラーハンドリング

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

#### 推奨コマンド（完全なデータ取得）

```bash
# 全店舗データ + MID通貨マッピング + 決済情報 + 拡張CSV出力（ヘッドレスモード）
node src/main.js --all-pages --payment-info --convert-csv --parallel-count 10 --headless

# デバッグ用（ブラウザ表示）
node src/main.js --all-pages --payment-info --convert-csv --parallel-count 10 --show
```

このコマンドは以下の処理を実行します：
- MIDと通貨の対応表を作成
- 全ページから店舗情報を抽出
- 10タブ並列で決済情報を収集
- 拡張CSV（mid,store_id,store_name,store_status,brand,currency）を出力

## 出力ファイル

推奨コマンドを実行すると、以下のファイルが`output/`ディレクトリに生成されます：

```
output/
├── mid-currency-mapping-2025-08-21.json    # MIDと通貨の対応表
├── stores-2025-08-21.json                  # 全店舗情報
├── payment-info-tabs-2025-08-21.json       # 決済情報（並列収集）
└── mid-mapping-2025-08-21.csv              # 拡張CSV（最終出力）
```

### CSV出力形式

最終的な`mid-mapping-*.csv`ファイルには以下のカラムが含まれます：

| カラム名 | 説明 | 例 |
|----------|------|-----|
| mid | MID情報 | `mid(814): WP-EPISALON-VM` |
| store_id | 店舗ID | `7044` |
| store_name | 店舗名 | `スマイル郡山` |
| store_status | 店舗ステータス | `有効` |
| brand | ブランド | `VISA`、`MASTER`、`JCB` |
| currency | 通貨 | `JPY`、`USD` |

## プロジェクト構成

```
mid-mapping/
├── src/
│   ├── main.js              # メイン実行ファイル
│   ├── index.js             # エントリポイント
│   ├── scraper.js           # WebScraperクラス
│   ├── vpay/                # VPay関連機能
│   │   ├── login.js         # ログイン機能
│   │   ├── mid-currency-mapping.js   # MID通貨マッピング作成
│   │   ├── store-list.js    # 店舗一覧アクセス機能
│   │   ├── store-table-extractor.js  # テーブル情報抽出機能
│   │   ├── store-table-extractor-all-pages.js  # 全ページ抽出
│   │   ├── collect-all-payment-info.js         # 決済情報収集（逐次）
│   │   ├── collect-all-payment-info-tabs.js    # 決済情報収集（並列）
│   │   ├── json-to-csv-converter.js            # JSON→CSV変換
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
   - `--show`オプションでブラウザを表示して実行
   - 手動でreCAPTCHAを解決

3. **セレクタが見つからない場合**
   - VPayのUIが変更された可能性があります
   - `src/vpay/login.js`や`src/vpay/store-list.js`のセレクタを更新

### デバッグ方法

1. ブラウザを表示して実行：
   ```bash
   node src/main.js --all-pages --payment-info --convert-csv --parallel-count 10 --show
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