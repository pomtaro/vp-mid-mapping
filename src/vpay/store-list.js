import { delay } from '../../utils/helpers.js';

const STORE_LIST_URL = 'https://cp.vpay.global/ja/store_management_lists';

/**
 * 店舗一覧ページにアクセスして表示件数を設定
 * @param {Object} scraper - ログイン済みのWebScraperインスタンス
 * @returns {Promise<boolean>} 成功/失敗のブール値
 */
export async function accessStoreList(scraper) {
  console.log('\n=== 店舗一覧ページアクセス ===\n');
  
  if (!scraper || !scraper.page) {
    console.error('有効なスクレイパーインスタンスが提供されていません');
    return false;
  }
  
  try {
    console.log('\n店舗一覧ページにアクセスしています...');
    await scraper.navigate(STORE_LIST_URL);
    console.log('店舗一覧ページにアクセスしました');
    
    // ページが完全に読み込まれるのを待つ
    await delay(3000);
    
    // React Selectのinputを探す
    // 注意: セレクタのIDは動的に生成される可能性があるため、より汎用的な方法を使用
    console.log('\n表示件数セレクタを検索しています...');
    
    // まず、React Selectコンポーネントを探す
    try {
      // より汎用的なセレクタを使用
      const reactSelectSelectors = [
        '#react-select-\\:R2l6\\:-input',  // 提供されたセレクタ（エスケープ済み）
        '[id^="react-select-"][id$="-input"]',  // react-selectで始まりinputで終わるID
        'input[id*="react-select"]',  // react-selectを含むinput
        '.css-1g6gooi input',  // React Selectのクラス名パターン
        'div[class*="react-select"] input'  // React Selectコンテナ内のinput
      ];
      
      let inputFound = false;
      let inputSelector = null;
      
      // 各セレクタを試す
      for (const selector of reactSelectSelectors) {
        try {
          await scraper.page.waitForSelector(selector, { timeout: 2000 });
          inputSelector = selector;
          inputFound = true;
          console.log(`セレクタが見つかりました: ${selector}`);
          break;
        } catch (e) {
          // このセレクタでは見つからなかった
          continue;
        }
      }
      
      if (!inputFound) {
        console.log('特定のセレクタが見つからないため、別の方法を試します...');
        
        // ページ内のすべてのinput要素を取得して、React Selectのものを特定
        const inputs = await scraper.page.$$('input');
        console.log(`ページ内に${inputs.length}個のinput要素が見つかりました`);
        
        // React Selectのinputを特定（通常、placeholderや親要素の特徴で判別）
        for (let i = 0; i < inputs.length; i++) {
          const input = inputs[i];
          const id = await input.evaluate(el => el.id);
          
          if (id && id.includes('react-select')) {
            inputSelector = `#${id}`;
            inputFound = true;
            console.log(`React Select inputが見つかりました: ${inputSelector}`);
            break;
          }
        }
      }
      
      if (!inputFound) {
        throw new Error('表示件数を変更するためのセレクタが見つかりませんでした');
      }
      
      // inputに値を入力
      console.log('\n表示件数を500に設定しています...');
      
      // 既存の値をクリアしてから入力
      await scraper.page.click(inputSelector);
      await delay(500);
      
      // 全選択してから削除
      await scraper.page.keyboard.down('Control');
      await scraper.page.keyboard.press('A');
      await scraper.page.keyboard.up('Control');
      await scraper.page.keyboard.press('Backspace');
      
      // 500を入力
      await scraper.page.type(inputSelector, '500', { delay: 100 });
      console.log('500を入力しました');
      
      // Enterキーを押して確定
      await scraper.page.keyboard.press('Enter');
      console.log('Enterキーを押しました');
      
      // 変更が反映されるのを待つ
      await delay(2000);
      
      // スクリーンショットを保存
      await scraper.screenshot('vpay-store-list-500.png');
      console.log('スクリーンショットを保存しました');
      
      console.log('\n✅ 店舗一覧ページの表示件数を500に設定しました');
      
      return true;
      
    } catch (error) {
      console.error('表示件数の設定中にエラーが発生しました:', error.message);
      
      // デバッグ用：現在のページの状態を保存
      try {
        await scraper.screenshot('vpay-store-list-error.png');
        console.log('エラー時のスクリーンショットを保存しました');
      } catch (e) {
        // スクリーンショット保存も失敗した場合は無視
      }
      
      return false;
    }
    
  } catch (error) {
    console.error('店舗一覧ページへのアクセス中にエラーが発生しました:', error.message);
    return false;
  }
}