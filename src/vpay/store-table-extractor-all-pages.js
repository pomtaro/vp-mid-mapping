import { delay } from '../../utils/helpers.js';
import { extractStoreTable } from './store-table-extractor.js';
import { navigateToNextPage, getCurrentPageNumber } from './pagination.js';

/**
 * すべてのページから店舗情報を抽出
 * @param {Object} scraper - WebScraperインスタンス
 * @returns {Promise<{success: boolean, stores: Array<{href: string, text: string, rowIndex: number, page: number}>}>}
 */
export async function extractAllStores(scraper) {
  console.log('\n=== 全ページの店舗情報抽出 ===\n');
  
  if (!scraper || !scraper.page) {
    console.error('有効なスクレイパーインスタンスが提供されていません');
    return { success: false, stores: [] };
  }
  
  const allStores = [];
  let pageNumber = 1;
  let hasMorePages = true;
  let globalRowIndex = 1; // 全ページを通しての行番号
  
  try {
    while (hasMorePages) {
      console.log(`\n--- ページ ${pageNumber} の処理 ---`);
      
      // 現在のページから店舗情報を抽出
      const { success, stores } = await extractStoreTable(scraper);
      
      if (!success) {
        console.error(`ページ ${pageNumber} の抽出に失敗しました`);
        break;
      }
      
      // ページ番号を追加し、rowIndexを連番に更新
      const storesWithPage = stores.map((store, index) => ({
        ...store,
        rowIndex: globalRowIndex + index, // 連番のrowIndex
        page: pageNumber
      }));
      allStores.push(...storesWithPage);
      
      // 次のページ用にglobalRowIndexを更新
      globalRowIndex += stores.length;
      
      console.log(`ページ ${pageNumber} から ${stores.length} 件の店舗情報を取得しました`);
      console.log(`現在の合計: ${allStores.length} 件`);
      
      // 次のページへ移動を試みる
      const navigationResult = await navigateToNextPage(scraper);
      
      if (!navigationResult.success || !navigationResult.hasNextPage) {
        hasMorePages = false;
        console.log('\nすべてのページの処理が完了しました');
      } else {
        pageNumber++;
        // 次のページの読み込みを待機
        await delay(2000);
      }
    }
    
    // 結果のサマリー
    console.log('\n=== 抽出結果サマリー ===');
    console.log(`総ページ数: ${pageNumber}`);
    console.log(`総店舗数: ${allStores.length}`);
    
    // ページごとの件数を表示
    const pageStats = {};
    allStores.forEach(store => {
      pageStats[store.page] = (pageStats[store.page] || 0) + 1;
    });
    
    console.log('\nページごとの件数:');
    Object.entries(pageStats).forEach(([page, count]) => {
      console.log(`  ページ ${page}: ${count} 件`);
    });
    
    return {
      success: true,
      stores: allStores
    };
    
  } catch (error) {
    console.error('全ページ抽出中にエラーが発生しました:', error.message);
    
    // エラー時でも取得済みのデータは返す
    return {
      success: false,
      stores: allStores
    };
  }
}