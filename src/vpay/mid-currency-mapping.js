import { delay } from '../../utils/helpers.js';

const MERCHANTS_URL = 'https://cp.vpay.global/ja/merchants';

/**
 * 加盟店一覧ページからMIDと通貨の対応表を作成
 * @param {Object} scraper - ログイン済みのWebScraperインスタンス
 * @returns {Promise<{success: boolean, mappings?: Array, filePath?: string}>} 処理結果とマッピングデータ
 */
export async function createMidCurrencyMapping(scraper) {
  console.log('\n=== MIDと通貨の対応表作成 ===\n');
  
  if (!scraper || !scraper.page) {
    console.error('有効なスクレイパーインスタンスが提供されていません');
    return { success: false };
  }
  
  try {
    console.log('MID一覧ページにアクセスしています...');
    await scraper.navigate(MERCHANTS_URL);
    console.log('MID一覧ページにアクセスしました');
    
    // ページが完全に読み込まれるのを待つ
    await delay(3000);
    
    // React Selectの表示件数セレクタを変更
    console.log('\n表示件数を100に設定しています...');
    
    try {
      // 表示件数セレクタを探す
      const displayCountSelectors = [
        '#react-select-\\:r1\\:-input',  // 提供されたセレクタ（エスケープ済み）
        '[id^="react-select-"][id$="-input"]',  // react-selectで始まりinputで終わるID
        'input[id*="react-select"]',  // react-selectを含むinput
        '.css-1g6gooi input',  // React Selectのクラス名パターン
        'div[class*="react-select"] input'  // React Selectコンテナ内のinput
      ];
      
      let inputFound = false;
      let inputSelector = null;
      
      // 各セレクタを試す
      for (const selector of displayCountSelectors) {
        try {
          await scraper.page.waitForSelector(selector, { timeout: 2000 });
          inputSelector = selector;
          inputFound = true;
          console.log(`表示件数セレクタが見つかりました: ${selector}`);
          break;
        } catch (e) {
          continue;
        }
      }
      
      if (!inputFound) {
        console.log('特定のセレクタが見つからないため、別の方法を試します...');
        
        // ページ内のすべてのinput要素を取得して、React Selectのものを特定
        const inputs = await scraper.page.$$('input');
        console.log(`ページ内に${inputs.length}個のinput要素が見つかりました`);
        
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
      
      if (inputFound && inputSelector) {
        // inputに値を入力
        await scraper.page.click(inputSelector);
        await delay(500);
        
        // 全選択してから削除
        await scraper.page.keyboard.down('Control');
        await scraper.page.keyboard.press('A');
        await scraper.page.keyboard.up('Control');
        await scraper.page.keyboard.press('Backspace');
        
        // 100を入力
        await scraper.page.type(inputSelector, '100', { delay: 100 });
        console.log('100を入力しました');
        
        // Enterキーを押して確定
        await scraper.page.keyboard.press('Enter');
        console.log('Enterキーを押しました');
        
        // 変更が反映されるのを待つ
        await delay(3000);
      } else {
        console.warn('表示件数セレクタが見つかりませんでした。デフォルトの表示件数で処理を続行します。');
      }
      
    } catch (error) {
      console.warn('表示件数の変更中にエラーが発生しましたが、処理を続行します:', error.message);
    }
    
    // テーブルが表示されるまで待機
    console.log('\nテーブルの読み込みを待機しています...');
    
    const tableSelector = 'table.table.table-striped.table-responsive';
    await scraper.page.waitForSelector(tableSelector, { timeout: 10000 });
    console.log('テーブルが見つかりました');
    
    // テーブルのデータ行が読み込まれるまで待機
    await scraper.page.waitForFunction(
      () => {
        const table = document.querySelector('table.table.table-striped.table-responsive');
        if (!table) return false;
        const tbody = table.querySelector('tbody');
        if (!tbody) return false;
        const rows = tbody.querySelectorAll('tr');
        return rows.length > 0;
      },
      { timeout: 10000 }
    );
    console.log('テーブルデータの読み込みを確認しました');
    
    // すべての行からMIDと通貨を抽出
    console.log('\nMIDと通貨の情報を抽出しています...');
    
    const mappings = await scraper.page.evaluate(() => {
      const table = document.querySelector('table.table.table-striped.table-responsive');
      if (!table) {
        throw new Error('テーブルが見つかりません');
      }
      
      const tbody = table.querySelector('tbody');
      if (!tbody) {
        throw new Error('テーブルのtbodyが見つかりません');
      }
      
      const rows = tbody.querySelectorAll('tr');
      const mappings = [];
      
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const cells = row.querySelectorAll('td');
        
        if (cells.length >= 5) {
          // MIDは2番目のセル（インデックス1）から「；」の前の数字部分を抽出
          const midCell = cells[1];
          const midText = midCell ? midCell.textContent.trim() : '';
          const mid = midText.split('；')[0].trim();
          
          // 通貨は5番目のセル（インデックス4）
          const currencyCell = cells[4];
          const currency = currencyCell ? currencyCell.textContent.trim() : '';
          
          if (mid && currency) {
            mappings.push({
              rowIndex: i + 1,
              mid: mid,
              currency: currency,
              fullMidText: midText  // デバッグ用に完全なテキストも保存
            });
          }
        }
      }
      
      return mappings;
    });
    
    console.log(`✅ ${mappings.length}件のMIDと通貨のマッピングを抽出しました`);
    
    // 抽出したデータをファイルに保存
    if (mappings.length > 0) {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
      const outputFile = `./output/mid-currency-mapping-${timestamp}.json`;
      
      try {
        const fs = await import('fs/promises');
        
        // outputディレクトリを作成
        await fs.mkdir('./output', { recursive: true });
        
        // マッピングデータを整理
        const mappingData = {
          extractedAt: new Date().toISOString(),
          totalCount: mappings.length,
          mappings: mappings,
          // 簡単なルックアップ用
          lookup: mappings.reduce((acc, item) => {
            acc[item.mid] = item.currency;
            return acc;
          }, {})
        };
        
        // JSONファイルに保存
        await fs.writeFile(
          outputFile,
          JSON.stringify(mappingData, null, 2),
          'utf-8'
        );
        console.log(`MIDと通貨のマッピングをファイルに保存しました: ${outputFile}`);
        
        // スクリーンショットを保存
        await scraper.screenshot('vpay-merchants-mapping.png');
        console.log('スクリーンショットを保存しました');
        
        return { 
          success: true, 
          mappings: mappings, 
          filePath: outputFile,
          totalCount: mappings.length
        };
        
      } catch (error) {
        console.error('ファイル保存エラー:', error.message);
        return { success: false };
      }
    } else {
      console.error('MIDと通貨のマッピングデータが取得できませんでした');
      
      // デバッグ用スクリーンショット
      try {
        await scraper.screenshot('vpay-merchants-error.png');
        console.log('エラー時のスクリーンショットを保存しました');
      } catch (e) {
        // スクリーンショット保存も失敗した場合は無視
      }
      
      return { success: false };
    }
    
  } catch (error) {
    console.error('MIDと通貨のマッピング作成中にエラーが発生しました:', error.message);
    
    // デバッグ用スクリーンショット
    try {
      await scraper.screenshot('vpay-merchants-error.png');
      console.log('エラー時のスクリーンショットを保存しました');
    } catch (e) {
      // スクリーンショット保存も失敗した場合は無視
    }
    
    return { success: false };
  }
}