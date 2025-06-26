import { delay } from '../../utils/helpers.js';

/**
 * 店舗一覧テーブルから店舗情報を抽出
 * @param {Object} scraper - WebScraperインスタンス
 * @returns {Promise<{success: boolean, stores: Array<{href: string, text: string}>}>}
 */
export async function extractStoreTable(scraper) {
  console.log('\n=== 店舗テーブル情報抽出 ===\n');
  
  if (!scraper || !scraper.page) {
    console.error('有効なスクレイパーインスタンスが提供されていません');
    return { success: false, stores: [] };
  }
  
  try {
    // テーブルが更新されるのを待機
    console.log('テーブルの更新を待機しています（5秒）...');
    await delay(5000);
    
    // テーブルセレクタ
    const tableSelector = '#__next > main > div > div.row.general-table-pc > table';
    
    // テーブルの存在確認
    console.log('店舗一覧テーブルを検索しています...');
    await scraper.page.waitForSelector(tableSelector, { timeout: 10000 });
    console.log('テーブルが見つかりました');
    
    // テーブル内のすべてのtr要素からaタグのhrefを抽出
    console.log('店舗情報を抽出しています...');
    const stores = await scraper.page.evaluate((selector) => {
      const table = document.querySelector(selector);
      if (!table) return [];
      
      // すべてのtr要素を取得
      const rows = table.querySelectorAll('tr');
      const storeData = [];
      
      // 各行を処理（ヘッダー行も含む場合があるので注意）
      rows.forEach((row, index) => {
        // tr内のすべてのaタグを検索
        const links = row.querySelectorAll('a');
        
        links.forEach(link => {
          const href = link.getAttribute('href');
          if (href) {
            // リンクのテキストも取得（店舗名などの情報として）
            const text = link.textContent?.trim() || '';
            storeData.push({
              href: href,
              text: text,
              rowIndex: index
            });
          }
        });
      });
      
      return storeData;
    }, tableSelector);
    
    console.log(`\n抽出完了: ${stores.length}件の店舗リンクを取得しました`);
    
    // 最初の5件を表示（デバッグ用）
    if (stores.length > 0) {
      console.log('\n取得したリンクの例（最初の5件）:');
      stores.slice(0, 5).forEach((store, index) => {
        console.log(`${index + 1}. ${store.text || '(テキストなし)'}`);
        console.log(`   URL: ${store.href}`);
      });
      
      if (stores.length > 5) {
        console.log(`... 他 ${stores.length - 5} 件`);
      }
    }
    
    // 結果をファイルに保存（オプション）
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `store-links-${timestamp}.json`;
    
    try {
      await scraper.page.evaluate((data, fname) => {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fname;
        // 自動ダウンロードはセキュリティ制限により動作しない場合があります
        console.log('店舗リンクデータ:', data);
      }, stores, filename);
    } catch (e) {
      // ファイル保存エラーは無視
    }
    
    return {
      success: true,
      stores: stores
    };
    
  } catch (error) {
    console.error('テーブル情報の抽出中にエラーが発生しました:', error.message);
    
    // エラー時のスクリーンショット
    try {
      await scraper.screenshot('store-table-error.png');
      console.log('エラー時のスクリーンショットを保存しました');
    } catch (e) {
      // スクリーンショット保存エラーは無視
    }
    
    return { success: false, stores: [] };
  }
}