import { delay } from '../../utils/helpers.js';

/**
 * 店舗詳細ページから決済情報を抽出（最適化版）
 * @param {Object} scraper - WebScraperインスタンス
 * @param {Object} store - 店舗情報（href, text, rowIndex等を含む）
 * @returns {Promise<{success: boolean, data: Object}>}
 */
export async function extractStorePaymentInfoOptimized(scraper, store) {
  if (!scraper || !scraper.page || !store || !store.href) {
    console.error('有効なパラメータが提供されていません');
    return { success: false, data: null };
  }
  
  try {
    const baseUrl = 'https://cp.vpay.global';
    const paymentUrl = baseUrl + store.href.replace('?open=info', '?open=payment_line');
    
    console.log(`店舗 ${store.rowIndex} の決済情報を取得: ${paymentUrl}`);
    
    // ページに移動（domcontentloadedで早期に進む）
    await scraper.page.goto(paymentUrl, {
      waitUntil: 'domcontentloaded',
      timeout: 30000
    });
    
    // 必要な要素が読み込まれるまで待機（固定待機を削除）
    await Promise.race([
      scraper.page.waitForSelector('.store_management__payment-line-wrapper', { timeout: 10000 }),
      scraper.page.waitForSelector('[class*="select__input"]', { timeout: 10000 })
    ]);
    
    // React Selectの初期化を少し待つ（5秒→1秒に短縮）
    await delay(1000);
    
    // 並列で複数の情報を取得
    const [storeStatus, storeName, midData] = await Promise.all([
      // 店舗ステータスを取得
      scraper.page.$eval(
        '#__next > main > div > div.container > div.store_management > div.standard-info > form > div.grid.grid-cols-\\[2fr_1fr\\].gap-2.p-4 > div.info-summary > div.css-3iigni-container > div > div.css-hlgwow > div.css-olqui2-singleValue',
        el => el.textContent?.trim() || ''
      ).catch(() => ''),
      
      // 店舗名を取得
      scraper.page.$eval(
        '#__next > main > div > div.container > div.store_management > div.standard-info > form > div.grid.grid-cols-\\[2fr_1fr\\].gap-2.p-4 > div.mt-4.mb-6.grid.grid-cols-2.justify-between.gap-y-2.gap-x-4.px-6 > p:nth-child(8) > input',
        el => el.value || ''
      ).catch(() => ''),
      
      // MID情報を取得
      scraper.page.evaluate(() => {
        const wrapper = document.querySelector('.store_management__payment-line-wrapper');
        if (!wrapper) return null;
        
        const form = wrapper.querySelector('form');
        if (!form) return null;
        
        const divs = Array.from(form.children).filter(child => child.tagName === 'DIV').slice(0, 7);
        const cardTypes = ['visa', 'master', 'jcb', 'amex', 'discover', 'diners', 'unionpay'];
        const result = {};
        
        divs.forEach((div, index) => {
          if (index < cardTypes.length) {
            const cardType = cardTypes[index];
            const values = [];
            
            const valueElements = div.querySelectorAll('.select__single-value.css-1dimb5e-singleValue');
            valueElements.forEach((element) => {
              const text = element.textContent?.trim();
              if (text && !text.includes('Select...')) {
                values.push(text);
              }
            });
            
            if (values.length === 0) {
              const alternativeElements = div.querySelectorAll('[class*="singleValue"]');
              alternativeElements.forEach((element) => {
                const text = element.textContent?.trim();
                if (text && !text.includes('Select...') && text.includes('mid(')) {
                  values.push(text);
                }
              });
            }
            
            result[cardType] = values;
          }
        });
        
        return result;
      })
    ]);
    
    // MIDデータを整形
    const visaMIDs = {};
    const masterMIDs = {};
    const jcbMIDs = {};
    
    if (midData) {
      if (midData.visa && midData.visa.length > 0) {
        midData.visa.forEach((value, index) => {
          visaMIDs[`visa_mid_${index}`] = value;
        });
      }
      
      if (midData.master && midData.master.length > 0) {
        midData.master.forEach((value, index) => {
          masterMIDs[`master_mid_${index}`] = value;
        });
      }
      
      if (midData.jcb && midData.jcb.length > 0) {
        midData.jcb.forEach((value, index) => {
          jcbMIDs[`jcb_mid_${index}`] = value;
        });
      }
    }
    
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