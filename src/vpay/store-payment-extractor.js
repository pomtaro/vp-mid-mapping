import { delay } from '../../utils/helpers.js';

/**
 * 店舗詳細ページから決済情報を抽出
 * @param {Object} scraper - WebScraperインスタンス
 * @param {Object} store - 店舗情報（href, text, rowIndex等を含む）
 * @returns {Promise<{success: boolean, data: Object}>}
 */
export async function extractStorePaymentInfo(scraper, store) {
  if (!scraper || !scraper.page || !store || !store.href) {
    console.error('有効なパラメータが提供されていません');
    return { success: false, data: null };
  }
  
  try {
    // URLを構築（?open=infoを?open=payment_lineに変換）
    const baseUrl = 'https://cp.vpay.global';
    const paymentUrl = baseUrl + store.href.replace('?open=info', '?open=payment_line');
    
    console.log(`店舗 ${store.rowIndex} の決済情報を取得: ${paymentUrl}`);
    
    // ページに移動
    await scraper.page.goto(paymentUrl, {
      waitUntil: 'networkidle0',
      timeout: 60000
    });
    
    // ページ読み込み待機（React Selectの描画を待つ）
    await delay(5000);
    
    // React Selectが完全に読み込まれるのを待つ
    try {
      await scraper.page.waitForSelector('[class*="select__input"]', { timeout: 5000 });
    } catch (e) {
      console.log('React Select要素の読み込みを待機中...');
    }
    
    // 店舗ステータスを取得（以前のstore_name）
    const storeStatusSelector = '#__next > main > div > div.container > div.store_management > div.standard-info > form > div.grid.grid-cols-\\[2fr_1fr\\].gap-2.p-4 > div.info-summary > div.css-3iigni-container > div > div.css-hlgwow > div.css-olqui2-singleValue';
    
    let storeStatus = '';
    try {
      await scraper.page.waitForSelector(storeStatusSelector, { timeout: 5000 });
      storeStatus = await scraper.page.$eval(storeStatusSelector, el => el.textContent?.trim() || '');
    } catch (e) {
      console.log('店舗ステータスの取得に失敗しました');
    }
    
    // 実際の店舗名を取得（input要素のvalueから）
    const storeNameInputSelector = '#__next > main > div > div.container > div.store_management > div.standard-info > form > div.grid.grid-cols-\\[2fr_1fr\\].gap-2.p-4 > div.mt-4.mb-6.grid.grid-cols-2.justify-between.gap-y-2.gap-x-4.px-6 > p:nth-child(8) > input';
    
    let storeName = '';
    try {
      await scraper.page.waitForSelector(storeNameInputSelector, { timeout: 5000 });
      storeName = await scraper.page.$eval(storeNameInputSelector, el => el.value || '');
      console.log(`店舗名を取得: ${storeName}`);
    } catch (e) {
      console.log('店舗名の取得に失敗しました（input要素から）');
    }
    
    // MID情報を取得する新しい関数
    const getAllMIDs = async () => {
      const midData = await scraper.page.evaluate(() => {
        // store_management__payment-line-wrapper要素を探す
        const wrapper = document.querySelector('.store_management__payment-line-wrapper');
        if (!wrapper) {
          console.log('payment-line-wrapper not found');
          return null;
        }
        
        // form要素を探す
        const form = wrapper.querySelector('form');
        if (!form) {
          console.log('form not found');
          return null;
        }
        
        // form直下のdivを取得（最初の7個が重要）
        const divs = Array.from(form.children).filter(child => child.tagName === 'DIV').slice(0, 7);
        console.log(`Found ${divs.length} card type divs`);
        
        const cardTypes = ['visa', 'master', 'jcb', 'amex', 'discover', 'diners', 'unionpay'];
        const result = {};
        
        divs.forEach((div, index) => {
          if (index < cardTypes.length) {
            const cardType = cardTypes[index];
            const midData = [];
            
            // MIDステータスを取得（各カードタイプのindexに基づいてセレクタを構築）
            const statusSelector = `.store_management__payment-line-wrapper form > div:nth-child(${index + 1}) .flex-container > div:nth-child(2) > div.col-md-2 > div`;
            const statusElement = document.querySelector(statusSelector);
            const midStatus = statusElement?.textContent?.trim() || '';
            
            // select__single-value css-1dimb5e-singleValue クラスを持つ要素を探す
            const valueElements = div.querySelectorAll('.select__single-value.css-1dimb5e-singleValue');
            
            valueElements.forEach((element) => {
              const text = element.textContent?.trim();
              if (text && !text.includes('Select...')) {
                // MID値とステータスをオブジェクトとして保存
                midData.push({
                  mid: text,
                  status: midStatus
                });
              }
            });
            
            // 値が見つからない場合は、他のセレクタパターンも試す
            if (midData.length === 0) {
              // より広範囲なセレクタで探す
              const alternativeElements = div.querySelectorAll('[class*="singleValue"]');
              alternativeElements.forEach((element) => {
                const text = element.textContent?.trim();
                if (text && !text.includes('Select...') && text.includes('mid(')) {
                  midData.push({
                    mid: text,
                    status: midStatus
                  });
                }
              });
            }
            
            result[cardType] = midData;
          }
        });
        
        return result;
      });
      
      if (!midData) {
        console.log('MID data extraction failed');
        return { visa: {}, master: {}, jcb: {} };
      }
      
      // 結果を整形
      const visaMIDs = {};
      const masterMIDs = {};
      const jcbMIDs = {};
      
      // VISA
      if (midData.visa && midData.visa.length > 0) {
        midData.visa.forEach((midInfo, index) => {
          visaMIDs[`visa_mid_${index}`] = midInfo;
        });
      }
      
      // Master
      if (midData.master && midData.master.length > 0) {
        midData.master.forEach((midInfo, index) => {
          masterMIDs[`master_mid_${index}`] = midInfo;
        });
      }
      
      // JCB
      if (midData.jcb && midData.jcb.length > 0) {
        midData.jcb.forEach((midInfo, index) => {
          jcbMIDs[`jcb_mid_${index}`] = midInfo;
        });
      }
      
      console.log('MID extraction results:', {
        visa: Object.keys(visaMIDs).length,
        master: Object.keys(masterMIDs).length,
        jcb: Object.keys(jcbMIDs).length
      });
      
      return { visaMIDs, masterMIDs, jcbMIDs };
    };
    
    // MID情報を取得
    const { visaMIDs, masterMIDs, jcbMIDs } = await getAllMIDs();
    
    // 結果を構築
    const result = {
      store_id: store.href.match(/\/(\d+)\?/)?.[1] || '',
      store_name: storeName,
      store_status: storeStatus,
      href: store.href,
      row_index: store.rowIndex,
      page: store.page || 1,
      visa_mids: visaMIDs,
      master_mids: masterMIDs,
      jcb_mids: jcbMIDs,
      extracted_at: new Date().toISOString()
    };
    
    console.log(`✅ 店舗 ${store.rowIndex} の決済情報取得完了`);
    
    return {
      success: true,
      data: result
    };
    
  } catch (error) {
    console.error(`店舗 ${store.rowIndex} の決済情報取得中にエラー:`, error.message);
    
    // エラー時のスクリーンショット
    try {
      await scraper.screenshot(`payment-error-${store.rowIndex}.png`);
    } catch (e) {
      // スクリーンショット保存エラーは無視
    }
    
    return {
      success: false,
      data: null,
      error: error.message
    };
  }
}