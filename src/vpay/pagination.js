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
    // 次へボタンのセレクタ（新しいUI構造に対応）
    const nextButtonSelector = '#__next > main > div > div.flex.flex-col.items-center.space-y-3.py-4 > div.hidden.md\\:flex.items-center.space-x-1 > button:nth-child(5)';
    // 旧UIのセレクタ（フォールバック用）
    const oldNextButtonSelector = '#__next > main > div > ul > li.next > a';
    
    // 次へボタンの存在確認（新旧両方のセレクタを試す）
    console.log('次へボタンを検索しています...');
    let nextButton = await scraper.page.$(nextButtonSelector);
    let currentSelector = nextButtonSelector;
    
    // 新しいセレクタで見つからない場合、旧セレクタを試す
    if (!nextButton) {
      console.log('新UIの次へボタンが見つかりません。旧UIのセレクタを試します...');
      nextButton = await scraper.page.$(oldNextButtonSelector);
      currentSelector = oldNextButtonSelector;
    }
    
    if (!nextButton) {
      console.log('次へボタンが見つかりません');
      return { success: false, hasNextPage: false, message: 'Next button not found' };
    }
    
    // aria-disabled属性をチェック（現在のセレクタを使用）
    const isDisabled = await scraper.page.evaluate((selector) => {
      const button = document.querySelector(selector);
      return button?.getAttribute('aria-disabled') === 'true' || button?.disabled === true;
    }, currentSelector);
    
    if (isDisabled) {
      console.log('最後のページに到達しました（次へボタンが無効）');
      return { success: true, hasNextPage: false, message: 'Last page reached' };
    }
    
    // 次へボタンをクリック（現在のセレクタを使用）
    console.log('次のページへ移動しています...');
    await scraper.page.click(currentSelector);
    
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
      // 新UIの現在ページ番号を探す（aria-current="page"属性を持つボタン）
      const newUIActiveElement = document.querySelector('#__next > main > div > div.flex.flex-col.items-center.space-y-3.py-4 button[aria-current="page"]');
      if (newUIActiveElement) {
        const pageText = newUIActiveElement.textContent?.trim();
        const pageNum = parseInt(pageText, 10);
        if (!isNaN(pageNum)) return pageNum;
      }
      
      // 旧UIのアクティブなページ番号を持つ要素を探す（フォールバック）
      const oldUIActiveElement = document.querySelector('#__next > main > div > ul > li.active');
      if (oldUIActiveElement) {
        const pageText = oldUIActiveElement.textContent?.trim();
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