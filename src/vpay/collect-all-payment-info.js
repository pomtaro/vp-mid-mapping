import { extractStorePaymentInfo } from './store-payment-extractor.js';
import { delay } from '../../utils/helpers.js';
import fs from 'fs/promises';
import path from 'path';

/**
 * すべての店舗の決済情報を収集（逐次出力版）
 * @param {Object} scraper - WebScraperインスタンス
 * @param {string} storesFilePath - 店舗リストJSONファイルのパス
 * @param {Object} options - オプション設定
 * @returns {Promise<{success: boolean, results: Array, filePath: string}>}
 */
export async function collectAllPaymentInfo(scraper, storesFilePath, options = {}) {
  console.log('\n=== 全店舗の決済情報収集 ===\n');
  
  const {
    batchSize = 10,             // バッチサイズ
    delayBetweenStores = 2000,  // 店舗間の待機時間（ミリ秒）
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
    
    // resumeIndexをrowIndexとして扱い、実際の配列インデックスを見つける
    let startIndex = 0;
    if (resumeIndex > 0) {
      // rowIndexに基づいて開始位置を検索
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
    const outputFileName = `payment-info-${timestamp}.json`;
    const outputPath = path.join(outputDir, outputFileName);
    const progressPath = path.join(outputDir, `payment-info-progress-${timestamp}.json`);
    
    // 既存のファイルがある場合は読み込む（再開時）
    let existingData = null;
    if (startIndex > 0) {
      try {
        const existingContent = await fs.readFile(outputPath, 'utf-8');
        existingData = JSON.parse(existingContent);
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
    
    // 初期ファイルを作成（ヘッダー情報のみ）
    await saveResultsToFile(outputPath, {
      metadata: {
        source_file: storesFilePath,
        total_stores: stores.length,
        resume_row_index: resumeIndex,
        start_array_index: startIndex,
        start_time: new Date(startTime).toISOString(),
        status: 'processing'
      },
      results: results,
      errors: errors
    });
    
    // 各店舗の決済情報を取得
    for (let i = startIndex; i < stores.length; i++) {
      const store = stores[i];
      const storeNumber = i + 1;
      
      console.log(`\n[${storeNumber}/${stores.length}] 処理中...`);
      
      try {
        const result = await extractStorePaymentInfo(scraper, store);
        
        if (result.success && result.data) {
          results.push(result.data);
          console.log(`✅ 成功: ${result.data.store_name || `店舗 ${store.rowIndex}`}`);
        } else {
          const errorEntry = {
            store,
            error: result.error || 'Unknown error',
            timestamp: new Date().toISOString()
          };
          errors.push(errorEntry);
          console.log(`❌ 失敗: 店舗 ${store.rowIndex}`);
        }
        
        // 1件処理するごとにファイルを更新
        await saveResultsToFile(outputPath, {
          metadata: {
            source_file: storesFilePath,
            total_stores: stores.length,
            processed: storeNumber,
            success_count: results.length,
            error_count: errors.length,
            last_processed_index: i,
            start_time: new Date(startTime).toISOString(),
            last_updated: new Date().toISOString(),
            duration_minutes: ((Date.now() - startTime) / 1000 / 60).toFixed(2),
            status: 'processing'
          },
          results: results,
          errors: errors
        });
        
      } catch (error) {
        const errorEntry = {
          store,
          error: error.message,
          timestamp: new Date().toISOString()
        };
        errors.push(errorEntry);
        console.log(`❌ エラー: ${error.message}`);
        
        // エラー時もファイルを更新
        await saveResultsToFile(outputPath, {
          metadata: {
            source_file: storesFilePath,
            total_stores: stores.length,
            processed: storeNumber,
            success_count: results.length,
            error_count: errors.length,
            last_processed_index: i,
            start_time: new Date(startTime).toISOString(),
            last_updated: new Date().toISOString(),
            duration_minutes: ((Date.now() - startTime) / 1000 / 60).toFixed(2),
            status: 'processing'
          },
          results: results,
          errors: errors
        });
      }
      
      // 進捗を定期的に表示
      if (storeNumber % progressInterval === 0) {
        const elapsedTime = (Date.now() - startTime) / 1000 / 60; // 分
        const processedCount = storeNumber - startIndex;
        const remainingCount = stores.length - storeNumber;
        const estimatedRemaining = (elapsedTime / processedCount) * remainingCount;
        
        console.log(`\n=== 進捗状況 ===`);
        console.log(`処理済み: ${storeNumber}/${stores.length}`);
        console.log(`成功: ${results.length}, エラー: ${errors.length}`);
        console.log(`経過時間: ${elapsedTime.toFixed(1)} 分`);
        console.log(`推定残り時間: ${estimatedRemaining.toFixed(1)} 分`);
        console.log(`================\n`);
      }
      
      // バッチ処理の休憩
      if (storeNumber % batchSize === 0 && i < stores.length - 1) {
        console.log(`\n--- バッチ ${Math.floor(storeNumber / batchSize)} 完了 ---`);
        console.log(`5秒間休憩します...\n`);
        await delay(5000);
      } else if (i < stores.length - 1) {
        // 通常の店舗間待機
        await delay(delayBetweenStores);
      }
    }
    
    // 最終結果を保存（status を completed に更新）
    const finalData = {
      metadata: {
        source_file: storesFilePath,
        total_stores: stores.length,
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