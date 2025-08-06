import { extractStorePaymentInfo } from './store-payment-extractor.js';
import { delay } from '../../utils/helpers.js';
import fs from 'fs/promises';
import path from 'path';

/**
 * 複数のタブを使って並列処理（同一ブラウザセッション内）
 * @param {Object} scraper - メインのWebScraperインスタンス
 * @param {string} storesFilePath - 店舗リストJSONファイルのパス
 * @param {Object} options - オプション設定
 * @returns {Promise<{success: boolean, results: Array, filePath: string}>}
 */
export async function collectAllPaymentInfoTabs(scraper, storesFilePath, options = {}) {
  console.log('\n=== 全店舗の決済情報収集（タブ並列処理版） ===\n');
  
  const {
    parallelCount = 3,          // 並列処理数（タブ数）
    delayBetweenBatch = 3000,   // バッチ間の待機時間（ミリ秒）
    saveProgress = true,        // 進捗を定期的に保存
    progressInterval = 50,      // 進捗保存間隔
    resumeIndex = 0            // 再開インデックス（0から開始）
  } = options;
  
  if (!scraper || !scraper.page) {
    console.error('有効なスクレイパーインスタンスが提供されていません');
    return { success: false, results: [], filePath: null };
  }
  
  try {
    // 店舗リストを読み込む
    console.log(`店舗リストを読み込んでいます: ${storesFilePath}`);
    const storesData = await fs.readFile(storesFilePath, 'utf-8');
    const stores = JSON.parse(storesData);
    console.log(`${stores.length} 件の店舗が見つかりました`);
    console.log(`並列処理数（タブ数）: ${parallelCount}`);
    
    // resumeIndexをrowIndexとして扱い、実際の配列インデックスを見つける
    let startIndex = 0;
    if (resumeIndex > 0) {
      const foundIndex = stores.findIndex(store => store.rowIndex === resumeIndex);
      if (foundIndex === -1) {
        console.error(`rowIndex ${resumeIndex} の店舗が見つかりません`);
        return { success: false, results: [], filePath: null };
      }
      startIndex = foundIndex;
      console.log(`\n*** rowIndex ${resumeIndex} (配列インデックス ${startIndex}) から処理を再開します ***\n`);
    }
    
    const results = [];
    const errors = [];
    const startTime = Date.now();
    
    // タイムスタンプ付きの出力ファイル名を準備
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
    const outputDir = path.dirname(storesFilePath);
    const outputFileName = `payment-info-tabs-${timestamp}.json`;
    const outputPath = path.join(outputDir, outputFileName);
    
    // 既存のファイルがある場合は読み込む（再開時）
    if (startIndex > 0) {
      try {
        const existingContent = await fs.readFile(outputPath, 'utf-8');
        const existingData = JSON.parse(existingContent);
        if (existingData.results) {
          results.push(...existingData.results);
          console.log(`既存のデータから ${existingData.results.length} 件の結果を読み込みました`);
        }
        if (existingData.errors) {
          errors.push(...existingData.errors);
          console.log(`既存のデータから ${existingData.errors.length} 件のエラーを読み込みました`);
        }
      } catch (e) {
        console.log('既存のファイルが見つからないか読み込めません。新規作成します。');
      }
    }
    
    console.log(`\n処理開始時刻: ${new Date().toLocaleString('ja-JP')}`);
    console.log(`出力ファイル: ${outputPath}\n`);
    
    // 初期ファイルを作成
    await saveResultsToFile(outputPath, {
      metadata: {
        source_file: storesFilePath,
        total_stores: stores.length,
        parallel_count: parallelCount,
        processing_mode: 'tabs',
        resume_row_index: resumeIndex,
        start_array_index: startIndex,
        start_time: new Date(startTime).toISOString(),
        status: 'processing'
      },
      results: results,
      errors: errors
    });
    
    // 同じコンテキスト内で追加のタブ（ページ）を作成
    const context = scraper.page.context();
    const pages = [scraper.page]; // メインページ（既にログイン済み）
    
    // 追加のタブを作成
    for (let i = 1; i < parallelCount; i++) {
      const newPage = await context.newPage();
      pages.push(newPage);
      console.log(`タブ ${i + 1} を作成しました`);
    }
    
    console.log(`${parallelCount} 個のタブを準備しました（同一セッション内）`);
    
    // バッチ処理
    const maxBatches = options.batchLimit || Math.ceil((stores.length - startIndex) / parallelCount);
    let processedBatches = 0;
    
    for (let i = startIndex; i < stores.length && processedBatches < maxBatches; i += parallelCount) {
      const batchStores = stores.slice(i, Math.min(i + parallelCount, stores.length));
      const batchNumber = Math.floor((i - startIndex) / parallelCount) + 1;
      processedBatches++;
      
      console.log(`\n=== バッチ ${batchNumber} 処理中 (${i + 1}-${Math.min(i + parallelCount, stores.length)}/${stores.length}) ===`);
      
      // 並列処理
      const batchPromises = batchStores.map(async (store, index) => {
        const pageIndex = index % parallelCount;
        const page = pages[pageIndex];
        
        try {
          // 一時的なスクレイパーオブジェクトを作成
          const tempScraper = {
            page: page,
            screenshot: async (filename) => {
              const screenshotDir = process.env.SCREENSHOT_DIR || './screenshots';
              await fs.mkdir(screenshotDir, { recursive: true });
              await page.screenshot({ path: path.join(screenshotDir, filename) });
            }
          };
          
          const result = await extractStorePaymentInfo(tempScraper, store);
          
          if (result.success && result.data) {
            console.log(`✅ [タブ${pageIndex + 1}] 成功: ${result.data.store_name || `店舗 ${store.rowIndex}`}`);
            return { type: 'success', data: result.data };
          } else {
            console.log(`❌ [タブ${pageIndex + 1}] 失敗: 店舗 ${store.rowIndex}`);
            return {
              type: 'error',
              data: {
                store,
                error: result.error || 'Unknown error',
                timestamp: new Date().toISOString()
              }
            };
          }
        } catch (error) {
          console.log(`❌ [タブ${pageIndex + 1}] エラー: 店舗 ${store.rowIndex} - ${error.message}`);
          return {
            type: 'error',
            data: {
              store,
              error: error.message,
              timestamp: new Date().toISOString()
            }
          };
        }
      });
      
      // バッチの結果を待つ
      const batchResults = await Promise.all(batchPromises);
      
      // 結果を分類
      batchResults.forEach(result => {
        if (result.type === 'success') {
          results.push(result.data);
        } else {
          errors.push(result.data);
        }
      });
      
      // 進捗を保存
      const processedCount = Math.min(i + parallelCount, stores.length) - startIndex;
      await saveResultsToFile(outputPath, {
        metadata: {
          source_file: storesFilePath,
          total_stores: stores.length,
          parallel_count: parallelCount,
          processing_mode: 'tabs',
          processed: Math.min(i + parallelCount, stores.length),
          success_count: results.length,
          error_count: errors.length,
          last_processed_index: Math.min(i + parallelCount - 1, stores.length - 1),
          start_time: new Date(startTime).toISOString(),
          last_updated: new Date().toISOString(),
          duration_minutes: ((Date.now() - startTime) / 1000 / 60).toFixed(2),
          status: 'processing'
        },
        results: results,
        errors: errors
      });
      
      // 進捗を表示
      if ((i + parallelCount) % progressInterval <= parallelCount) {
        const elapsedTime = (Date.now() - startTime) / 1000 / 60; // 分
        const remainingCount = stores.length - Math.min(i + parallelCount, stores.length);
        const estimatedRemaining = (elapsedTime / processedCount) * remainingCount;
        
        console.log(`\n=== 進捗状況 ===`);
        console.log(`処理済み: ${Math.min(i + parallelCount, stores.length)}/${stores.length}`);
        console.log(`成功: ${results.length}, エラー: ${errors.length}`);
        console.log(`経過時間: ${elapsedTime.toFixed(1)} 分`);
        console.log(`推定残り時間: ${estimatedRemaining.toFixed(1)} 分`);
        console.log(`================\n`);
      }
      
      // バッチ制限に達した場合はメッセージを表示
      if (options.batchLimit && processedBatches >= options.batchLimit) {
        console.log(`\n指定されたバッチ数制限（${options.batchLimit}バッチ）に達しました`);
        break;
      }
      
      // 次のバッチまで待機
      if (i + parallelCount < stores.length && processedBatches < maxBatches) {
        console.log(`次のバッチまで ${delayBetweenBatch / 1000} 秒待機...`);
        await delay(delayBetweenBatch);
      }
    }
    
    // 追加のタブを閉じる（メインタブは残す）
    for (let i = 1; i < pages.length; i++) {
      await pages[i].close();
      console.log(`タブ ${i + 1} を閉じました`);
    }
    
    // 最終結果を保存
    const finalData = {
      metadata: {
        source_file: storesFilePath,
        total_stores: stores.length,
        parallel_count: parallelCount,
        processing_mode: 'tabs',
        processed: results.length + errors.length,
        success_count: results.length,
        error_count: errors.length,
        start_time: new Date(startTime).toISOString(),
        end_time: new Date().toISOString(),
        duration_minutes: ((Date.now() - startTime) / 1000 / 60).toFixed(2),
        status: 'completed'
      },
      results,
      errors
    };
    
    await saveResultsToFile(outputPath, finalData);
    
    // サマリーを表示
    console.log('\n=== 処理完了サマリー ===');
    console.log(`総店舗数: ${stores.length}`);
    console.log(`処理件数: ${stores.length - startIndex}`);
    console.log(`成功: ${results.length} 件`);
    console.log(`失敗: ${errors.length} 件`);
    console.log(`処理時間: ${finalData.metadata.duration_minutes} 分`);
    console.log(`結果ファイル: ${outputPath}`);
    
    return {
      success: true,
      results,
      filePath: outputPath
    };
    
  } catch (error) {
    console.error('全店舗決済情報収集中にエラー:', error.message);
    return {
      success: false,
      results: [],
      filePath: null,
      error: error.message
    };
  }
}

/**
 * 結果をファイルに保存
 * @param {string} filePath - 保存先ファイルパス
 * @param {Object} data - 保存するデータ
 */
async function saveResultsToFile(filePath, data) {
  try {
    await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (error) {
    console.error('ファイル保存エラー:', error.message);
    throw error;
  }
}