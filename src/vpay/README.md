# VPay ログイン機能

VPay (https://cp.vpay.global) へのログイン機能を提供します。

## 使用方法

### 1. 環境変数の設定

`.env`ファイルに以下の認証情報を設定してください：

```env
VPAY_LOGIN_ID=あなたのVPayログインID
VPAY_LOGIN_PASSWORD=あなたのVPayパスワード
```

### 2. ログイン実行

```javascript
import { loginToVPay } from './src/vpay/login.js';

// ログイン実行
const result = await loginToVPay({
  headless: false,  // ブラウザを表示する場合
  timeout: 120000   // タイムアウト時間（ミリ秒）
});

if (result.success) {
  // ログイン成功
  const scraper = result.scraper;
  
  // ここで追加の処理を実行
  // ...
  
  // 最後にブラウザを閉じる
  await scraper.close();
}
```

### 3. サンプルの実行

```bash
node src/examples/vpay-login-example.js
```

## 注意事項

- reCAPTCHAが表示される場合があります。その場合は手動で解決する必要があります
- ログイン後、`result.scraper`を使用して追加のスクレイピング処理を実行できます
- 処理完了後は必ず`scraper.close()`でブラウザを閉じてください

## トラブルシューティング

### ログインできない場合

1. 環境変数が正しく設定されているか確認
2. VPayのログインページの構造が変更されていないか確認
3. ネットワーク接続を確認
4. `headless: false`でブラウザを表示して手動操作を確認

### セレクタが見つからない場合

VPayのページ構造が変更された可能性があります。`src/vpay/login.js`のセレクタを更新してください：

- IDフィールド: `#__next > main > div > div.login-card > div > form > input:nth-child(2)`
- パスワードフィールド: `#__next > main > div > div.login-card > div > form > input:nth-child(4)`