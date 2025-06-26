import { WebScraper } from '../scraper.js';
import dotenv from 'dotenv';

dotenv.config();

const LOGIN_URL = 'https://cp.vpay.global/ja/login';

/**
 * VPayにログインする
 * @param {Object} options - オプション設定
 * @param {boolean} options.headless - ヘッドレスモードで実行するか
 * @param {number} options.timeout - タイムアウト時間（ミリ秒）
 * @returns {Promise<{success: boolean, scraper?: WebScraper}>} ログイン結果とスクレイパーインスタンス
 */
export async function loginToVPay(options = {}) {
  const scraper = new WebScraper({
    launchOptions: {
      headless: options.headless ?? (process.env.HEADLESS === 'true')
    }
  });

  try {
    console.log('VPayログインプロセス開始...');
    
    // ブラウザを初期化
    await scraper.init();
    console.log('ブラウザを起動しました');
    
    // ログインページにアクセス
    console.log('VPayログインページにアクセスしています...');
    await scraper.navigate(LOGIN_URL);
    console.log('ログインページにアクセスしました');
    
    // 環境変数からログイン情報を取得
    const loginId = process.env.VPAY_LOGIN_ID || process.env.LOGIN_ID;
    const loginPassword = process.env.VPAY_LOGIN_PASSWORD || process.env.LOGIN_PASSWORD;
    
    console.log('環境変数の読み込み状態:');
    console.log('LOGIN_ID:', loginId ? `${loginId.substring(0, 2)}***` : '未設定');
    console.log('LOGIN_PASSWORD:', loginPassword ? '***設定済み***' : '未設定');
    
    if (!loginId || !loginPassword) {
      throw new Error('環境変数 VPAY_LOGIN_ID または VPAY_LOGIN_PASSWORD が設定されていません');
    }
    
    // ページが完全に読み込まれるのを待つ
    await scraper.page.waitForTimeout(2000);
    
    // ログインフォームの入力
    console.log('ログイン情報を入力しています...');
    
    // IDフィールドのセレクタ
    const idSelector = '#__next > main > div > div.login-card > div > form > input:nth-child(2)';
    await scraper.page.waitForSelector(idSelector);
    
    // IDを入力（既存の値をクリアしてから）
    await scraper.page.click(idSelector, { clickCount: 3 });
    await scraper.page.keyboard.press('Backspace');
    await scraper.page.type(idSelector, loginId, { delay: 100 });
    console.log('IDを入力しました:', loginId.substring(0, 2) + '***');
    
    // パスワードフィールドのセレクタ
    const passwordSelector = '#__next > main > div > div.login-card > div > form > input:nth-child(4)';
    await scraper.page.waitForSelector(passwordSelector);
    
    // パスワードを入力（既存の値をクリアしてから）
    await scraper.page.click(passwordSelector, { clickCount: 3 });
    await scraper.page.keyboard.press('Backspace');
    await scraper.page.type(passwordSelector, loginPassword, { delay: 100 });
    console.log('パスワードを入力しました');
    
    // reCAPTCHAの確認
    try {
      await scraper.page.waitForSelector('iframe[src*="recaptcha"]', { timeout: 3000 });
      console.log('\n⚠️  reCAPTCHAが検出されました');
      console.log('手動でreCAPTCHAを解決してください:');
      console.log('1. 「私はロボットではありません」にチェック');
      console.log('2. 画像認証が表示された場合は指示に従って画像を選択');
      console.log('3. 認証完了後、ログインボタンをクリックしてください\n');
      console.log('待機中... (手動操作をお待ちしています)');
    } catch (error) {
      console.log('reCAPTCHAは検出されませんでした');
    }
    
    // ログイン成功を待機（最大2分）
    console.log('ログイン完了を待機しています（最大2分）...');
    const timeout = options.timeout || 120000; // 2分
    const startTime = Date.now();
    let loggedIn = false;
    
    while (!loggedIn && (Date.now() - startTime) < timeout) {
      const currentUrl = scraper.page.url();
      
      // ログイン成功の判定（URLが変更され、VPayのドメインに留まっている）
      if (currentUrl !== LOGIN_URL && currentUrl.includes('vpay.global')) {
        loggedIn = true;
        console.log('\n✅ ログインが成功しました！');
        console.log('現在のURL:', currentUrl);
        break;
      }
      
      // 1秒ごとにチェック
      await scraper.page.waitForTimeout(1000);
      
      // 残り時間を表示（10秒ごと）
      const elapsed = Math.floor((Date.now() - startTime) / 1000);
      if (elapsed % 10 === 0 && elapsed > 0) {
        const remaining = Math.floor((timeout - (Date.now() - startTime)) / 1000);
        console.log(`待機中... (残り${remaining}秒)`);
      }
    }
    
    if (!loggedIn) {
      console.log('\n❌ タイムアウト: ログインが完了しませんでした');
      await scraper.close();
      return { success: false };
    }
    
    // ログイン成功時、スクレイパーインスタンスを返す
    return { success: true, scraper };
    
  } catch (error) {
    console.error('\n❌ エラーが発生しました:', error.message);
    await scraper.close();
    return { success: false };
  }
}