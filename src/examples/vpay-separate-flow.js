import { loginToVPay } from '../vpay/login.js';
import { accessStoreList } from '../vpay/store-list.js';

/**
 * 分離されたフローの例
 * ログインと店舗一覧アクセスを別々に実行
 */
async function separateFlowExample() {
  let scraper = null;
  
  try {
    // 1. ログイン処理
    console.log('=== ログイン処理 ===\n');
    const loginResult = await loginToVPay({
      headless: false,  // ブラウザを表示
      timeout: 120000   // 2分のタイムアウト
    });
    
    if (!loginResult.success) {
      console.error('ログインに失敗しました');
      return;
    }
    
    scraper = loginResult.scraper;
    console.log('✅ ログイン成功\n');
    
    // 2. ログイン後の処理を自由に追加可能
    console.log('ログイン後の処理...');
    await scraper.page.waitForTimeout(2000);
    
    // 3. 店舗一覧ページへアクセス
    console.log('\n=== 店舗一覧ページアクセス ===');
    const success = await accessStoreList(scraper);
    
    if (!success) {
      console.error('店舗一覧ページへのアクセスに失敗しました');
      return;
    }
    
    console.log('✅ 店舗一覧ページアクセス成功\n');
    
    // 4. 追加の処理
    // 例: 別のページへアクセス、データ抽出など
    console.log('追加の処理を実行可能...');
    
    // 5秒待機
    await scraper.page.waitForTimeout(5000);
    
  } catch (error) {
    console.error('エラーが発生しました:', error);
  } finally {
    // ブラウザを閉じる
    if (scraper) {
      await scraper.close();
      console.log('\nブラウザを閉じました');
    }
  }
}

// 直接実行された場合
if (import.meta.url === `file://${process.argv[1]}`) {
  separateFlowExample();
}