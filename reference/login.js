require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });
const browserManager = require('../utils/browser');

const LOGIN_URL = 'https://cp.vpay.global/ja/login';

/**
 * VPayにログインする
 * @param {boolean} closeBrowser - ログイン後にブラウザを閉じるかどうか（デフォルト: true）
 * @returns {Promise<{success: boolean, page?: Object}>} ログイン結果とページインスタンス
 */
async function loginToVPay(closeBrowser = true) {
  try {
    // ブラウザを起動
    await browserManager.launch();
    const page = await browserManager.newPage('vpay-login');
    
    console.log('VPayログインページにアクセスしています...');
    
    // ログインページに移動
    await page.goto(LOGIN_URL, {
      waitUntil: 'networkidle2'
    });
    
    console.log('ログインページにアクセスしました');
    
    // 環境変数の確認
    const loginId = process.env.LOGIN_ID;
    const loginPassword = process.env.LOGIN_PASSWORD;
    
    console.log('環境変数の読み込み状態:');
    console.log('LOGIN_ID:', loginId ? `${loginId.substring(0, 2)}***` : '未設定');
    console.log('LOGIN_PASSWORD:', loginPassword ? '***設定済み***' : '未設定');
    
    if (!loginId || !loginPassword) {
      throw new Error('環境変数 LOGIN_ID または LOGIN_PASSWORD が設定されていません');
    }
    
    // 少し待機してページが完全に読み込まれるのを待つ
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // ログインフォームの入力
    // IDフィールドを探して入力
    const idSelector = '#__next > main > div > div.login-card > div > form > input:nth-child(2)';
    await page.waitForSelector(idSelector);
    
    // 既存の値をクリアしてから入力
    const idField = await page.$(idSelector);
    await idField.click({ clickCount: 3 });
    await page.keyboard.press('Backspace');
    await page.type(idSelector, loginId, { delay: 100 });
    console.log('IDを入力しました:', loginId.substring(0, 2) + '***');
    
    // パスワードフィールドを探して入力
    const passwordSelector = '#__next > main > div > div.login-card > div > form > input:nth-child(4)';
    await page.waitForSelector(passwordSelector);
    
    // 既存の値をクリアしてから入力
    const passwordField = await page.$(passwordSelector);
    await passwordField.click({ clickCount: 3 });
    await page.keyboard.press('Backspace');
    await page.type(passwordSelector, loginPassword, { delay: 100 });
    console.log('パスワードを入力しました');
    
    
    // reCAPTCHAが存在するか確認
    try {
      await page.waitForSelector('iframe[src*="recaptcha"]', { timeout: 3000 });
      console.log('\n⚠️  reCAPTCHAが検出されました');
      console.log('手動でreCAPTCHAを解決してください:');
      console.log('1. 「私はロボットではありません」にチェック');
      console.log('2. 画像認証が表示された場合は指示に従って画像を選択');
      console.log('3. 認証完了後、ログインボタンをクリックしてください\n');
      console.log('待機中... (手動操作をお待ちしています)');
    } catch (error) {
      console.log('reCAPTCHAは検出されませんでした');
    }
    
    // 手動操作のために長めに待機（2分間）
    console.log('手動ログインのために2分間待機します...');
    
    // ログイン成功を検知するためのループ
    const startTime = Date.now();
    const timeout = 120000; // 2分
    let loggedIn = false;
    
    while (!loggedIn && (Date.now() - startTime) < timeout) {
      // URLの変化を確認
      const currentUrl = page.url();
      if (currentUrl !== LOGIN_URL && currentUrl.includes('vpay')) {
        loggedIn = true;
        console.log('ログインが成功しました！');
        break;
      }
      
      // 1秒ごとにチェック
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    if (!loggedIn) {
      console.log('タイムアウト: 2分経過してもログインが完了しませんでした');
      return { success: false };
    }
    
    
    // 現在のURLを確認
    const currentUrl = page.url();
    console.log('現在のURL:', currentUrl);
    
    // ログイン成功時、ページインスタンスと成功フラグを返す
    return { success: true, page };
    
  } catch (error) {
    console.error('エラーが発生しました:', error);
    return { success: false };
  } finally {
    // closeBrowserがtrueの場合のみブラウザを閉じる
    if (closeBrowser) {
      await browserManager.close();
    }
  }
}

// エクスポート
module.exports = loginToVPay;

// スクリプトを直接実行した場合
if (require.main === module) {
  loginToVPay(true).then(result => {
    if (!result.success) {
      process.exit(1);
    }
  });
}