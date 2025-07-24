import { delay } from '../../utils/helpers.js';

/**
 * ページネーションの次へボタンをクリックして次のページへ移動
 * @param {Object} scraper - WebScraperインスタンス
 * @returns {Promise<{success: boolean, hasNextPage: boolean, message: string}>}
 */
export async function navigateToNextPage(scraper) {
  console.log('\n=== ページネーション処理 ===\n');
  
  if (!scraper || !scraper.page) {
    console.error('有効なスクレイパーインスタンスが提供されていません');
    return { success: false, hasNextPage: false, message: 'Invalid scraper instance' };
  }
  
  try {
    // 次へボタンのセレクタ
    const nextButtonSelector = '#__next > main > div > ul > li.next > a';
    
    // 次へボタンの存在確認
    console.log('次へボタンを検索しています...');
    const nextButton = await scraper.page.$(nextButtonSelector);
    
    if (!nextButton) {
      console.log('次へボタンが見つかりません');
      return { success: false, hasNextPage: false, message: 'Next button not found' };
    }
    
    // aria-disabled属性をチェック
    const isDisabled = await scraper.page.evaluate((selector) => {
      const button = document.querySelector(selector);
      return button?.getAttribute('aria-disabled') === 'true';
    }, nextButtonSelector);
    
    if (isDisabled) {
      console.log('最後のページに到達しました（次へボタンが無効）');
      return { success: true, hasNextPage: false, message: 'Last page reached' };
    }
    
    // 次へボタンをクリック
    console.log('次のページへ移動しています...');
    await scraper.page.click(nextButtonSelector);
    
    // ページの更新を待機
    console.log('ページの更新を待機しています（3秒）...');
    await delay(3000);
    
    // テーブルが更新されたことを確認
    const tableSelector = '#__next > main > div > div.row.general-table-pc > table';
    await scraper.page.waitForSelector(tableSelector, { timeout: 10000 });
    
    console.log('次のページへの移動が完了しました');
    return { success: true, hasNextPage: true, message: 'Successfully navigated to next page' };
    
  } catch (error) {
    console.error('ページネーション処理中にエラーが発生しました:', error.message);
    
    // エラー時のスクリーンショット
    try {
      await scraper.screenshot('pagination-error.png');
      console.log('エラー時のスクリーンショットを保存しました');
    } catch (e) {
      // スクリーンショット保存エラーは無視
    }
    
    return { success: false, hasNextPage: false, message: `Error: ${error.message}` };
  }
}

/**
 * 現在のページ番号を取得
 * @param {Object} scraper - WebScraperインスタンス
 * @returns {Promise<number>} 現在のページ番号（取得できない場合は-1）
 */
export async function getCurrentPageNumber(scraper) {
  if (!scraper || !scraper.page) {
    return -1;
  }
  
  try {
    // ページネーションのアクティブなページ番号を取得
    const currentPage = await scraper.page.evaluate(() => {
      // アクティブなページ番号を持つ要素を探す（実装はサイトの構造に依存）
      const activePageElement = document.querySelector('#__next > main > div > ul > li.active');
      if (activePageElement) {
        const pageText = activePageElement.textContent?.trim();
        const pageNum = parseInt(pageText, 10);
        return isNaN(pageNum) ? -1 : pageNum;
      }
      return -1;
    });
    
    return currentPage;
  } catch (error) {
    console.error('ページ番号の取得中にエラーが発生しました:', error.message);
    return -1;
  }
}