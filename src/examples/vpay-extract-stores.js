import { loginToVPay } from '../vpay/login.js';
import { accessStoreList } from '../vpay/store-list.js';
import { extractStoreTable } from '../vpay/store-table-extractor.js';

/**
 * 店舗情報抽出の例
 * ログイン → 店舗一覧 → テーブル情報抽出
 */
async function extractStoresExample() {
  let scraper = null;
  
  try {
    // 1. ログイン
    console.log('=== VPay店舗情報抽出 ===\n');
    const loginResult = await loginToVPay({
      headless: false,  // デバッグのためブラウザを表示
      timeout: 120000
    });
    
    if (!loginResult.success) {
      console.error('ログインに失敗しました');
      return;
    }
    
    scraper = loginResult.scraper;
    console.log('✅ ログイン成功\n');
    
    // 2. 店舗一覧ページへアクセス（表示件数500設定）
    console.log('店舗一覧ページにアクセス中...');
    const storeListSuccess = await accessStoreList(scraper);
    
    if (!storeListSuccess) {
      console.error('店舗一覧ページへのアクセスに失敗しました');
      return;
    }
    
    console.log('✅ 店舗一覧ページアクセス成功\n');
    
    // 3. テーブル情報を抽出
    console.log('テーブル情報を抽出中...');
    const extractResult = await extractStoreTable(scraper);
    
    if (!extractResult.success) {
      console.error('テーブル情報の抽出に失敗しました');
      return;
    }
    
    console.log(`\n✅ 抽出完了: ${extractResult.stores.length}件の店舗情報`);
    
    // 4. 結果の表示
    if (extractResult.stores.length > 0) {
      console.log('\n=== 抽出結果サマリー ===');
      console.log(`総店舗数: ${extractResult.stores.length}件`);
      
      // URLパターンの分析
      const urlPatterns = {};
      extractResult.stores.forEach(store => {
        const match = store.href.match(/\/(\w+)\//);
        if (match) {
          const pattern = match[1];
          urlPatterns[pattern] = (urlPatterns[pattern] || 0) + 1;
        }
      });
      
      console.log('\nURLパターン:');
      Object.entries(urlPatterns).forEach(([pattern, count]) => {
        console.log(`  ${pattern}: ${count}件`);
      });
      
      // サンプルデータを表示
      console.log('\n最初の10件:');
      extractResult.stores.slice(0, 10).forEach((store, index) => {
        console.log(`${index + 1}. ${store.text}`);
        console.log(`   ${store.href}`);
      });
    }
    
    // 5秒待機
    console.log('\n5秒後に終了します...');
    await scraper.page.waitForTimeout(5000);
    
  } catch (error) {
    console.error('エラーが発生しました:', error);
  } finally {
    if (scraper) {
      await scraper.close();
      console.log('\nブラウザを閉じました');
    }
  }
}

// 直接実行された場合
if (import.meta.url === `file://${process.argv[1]}`) {
  extractStoresExample();
}