import { loginToVPay } from './vpay/login.js';
import { createMidCurrencyMapping } from './vpay/mid-currency-mapping.js';
import { accessStoreList } from './vpay/store-list.js';
import { extractStoreTable } from './vpay/store-table-extractor.js';
import { extractAllStores } from './vpay/store-table-extractor-all-pages.js';
import { collectAllPaymentInfo } from './vpay/collect-all-payment-info.js';
import { collectAllPaymentInfoTabs } from './vpay/collect-all-payment-info-tabs.js';
import JsonToCsvConverter from './vpay/json-to-csv-converter.js';
import { delay } from '../utils/helpers.js';
import dotenv from 'dotenv';
import fs from 'fs/promises';

dotenv.config();

/**
 * メイン実行関数
 */
async function main(options = {}) {
  console.log('=== VPay店舗管理システム ===');
  console.log(`実行時刻: ${new Date().toLocaleString('ja-JP')}`);
  console.log('================================\n');
  
  let scraper = null;
  let storesFilePath = options.inputFile;
  
  try {
    // 既存のファイルから決済情報を収集する場合
    if (options.inputFile && options.paymentInfo) {
      console.log('既存の店舗リストから決済情報を収集します');
      console.log(`入力ファイル: ${options.inputFile}\n`);
      
      // ファイルの存在確認
      try {
        await fs.access(options.inputFile);
      } catch (error) {
        console.error(`ファイルが見つかりません: ${options.inputFile}`);
        process.exit(1);
      }
      
      // ログイン
      console.log('ステップ1: VPayにログイン');
      const loginResult = await loginToVPay({
        headless: options.headless,
        timeout: 180000  // 3分のタイムアウト
      });
      
      if (!loginResult.success) {
        console.error('\nログインに失敗しました');
        process.exit(1);
      }
      
      scraper = loginResult.scraper;
      console.log('✅ ログイン完了\n');
      
    } else {
      // 通常の店舗リスト取得フロー
      // ステップ1: ログイン
      console.log('ステップ1: VPayにログイン');
      const loginResult = await loginToVPay({
        headless: options.headless,
        timeout: 180000  // 3分のタイムアウト
      });
      
      if (!loginResult.success) {
        console.error('\nログインに失敗しました');
        process.exit(1);
      }
      
      scraper = loginResult.scraper;
      console.log('✅ ログイン完了\n');
      
      // ステップ2: MIDと通貨の対応表を作成（オプション）
      if (!options.skipMidMapping) {
        console.log('ステップ2: MIDと通貨の対応表を作成');
        const mappingResult = await createMidCurrencyMapping(scraper);
        
        if (!mappingResult.success) {
          console.error('\nMIDと通貨の対応表作成に失敗しました');
          process.exit(1);
        } else {
          console.log(`✅ MIDと通貨の対応表作成完了`);
          console.log(`保存先: ${mappingResult.filePath}\n`);
        }
      }
      
      // ステップ3: 店舗一覧ページにアクセス
      console.log('ステップ3: 店舗一覧ページにアクセス');
      const storeListSuccess = await accessStoreList(scraper);
      
      if (!storeListSuccess) {
        console.error('\n店舗一覧ページへのアクセスに失敗しました');
        process.exit(1);
      }
      
      console.log('✅ 店舗一覧ページアクセス完了\n');
      
      // ステップ4: 店舗テーブル情報を抽出
      console.log('ステップ4: 店舗テーブル情報を抽出');
      
      let extractResult;
      if (options.allPages) {
        // 全ページから抽出
        extractResult = await extractAllStores(scraper);
      } else {
        // 現在のページのみから抽出
        extractResult = await extractStoreTable(scraper);
      }
    
      if (!extractResult.success) {
        console.error('\n店舗情報の抽出に失敗しました');
        process.exit(1);
      }
      
      console.log(`✅ ${extractResult.stores.length}件の店舗情報を抽出しました\n`);
      
      // 抽出したデータをファイルに保存
      if (extractResult.stores.length > 0) {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
        const outputFile = `./output/stores-${timestamp}.json`;
        
        try {
          // outputディレクトリを作成
          await fs.mkdir('./output', { recursive: true });
          
          // JSONファイルに保存
          await fs.writeFile(
            outputFile,
            JSON.stringify(extractResult.stores, null, 2),
            'utf-8'
          );
          console.log(`店舗情報をファイルに保存しました: ${outputFile}`);
          storesFilePath = outputFile;
        } catch (error) {
          console.error('ファイル保存エラー:', error.message);
          process.exit(1);
        }
      }
    }
    
    // ステップ5: 決済情報を収集（オプション）
    if (options.paymentInfo && storesFilePath) {
      console.log('\nステップ5: 決済情報を収集');
      console.log(`店舗リストファイル: ${storesFilePath}`);
      
      let paymentResult;
      
      if (options.parallel) {
        // タブ並列処理版を使用（同一ブラウザセッション内）
        console.log(`タブ並列処理モード: ${options.parallelCount || 3} タブで処理`);
        console.log('（同一ブラウザセッション内で実行 - 再ログイン不要）');
        if (options.batchLimit) {
          console.log(`バッチ数制限: ${options.batchLimit}バッチのみ処理`);
        }
        paymentResult = await collectAllPaymentInfoTabs(scraper, storesFilePath, {
          parallelCount: options.parallelCount || 3,
          delayBetweenBatch: 3000,
          saveProgress: true,
          progressInterval: 50,
          resumeIndex: options.resumeIndex || 0,
          batchLimit: options.batchLimit
        });
      } else {
        // 通常の逐次処理版を使用
        console.log('逐次処理モード');
        if (options.batchLimit) {
          console.log(`バッチ数制限: ${options.batchLimit}バッチのみ処理`);
        }
        paymentResult = await collectAllPaymentInfo(scraper, storesFilePath, {
          batchSize: 10,
          delayBetweenStores: options.fastMode ? 500 : 2000,
          saveProgress: true,
          progressInterval: 50,
          resumeIndex: options.resumeIndex || 0,
          batchLimit: options.batchLimit
        });
      }
      
      if (paymentResult.success) {
        console.log(`\n✅ 決済情報の収集が完了しました`);
        console.log(`保存先: ${paymentResult.filePath}`);
        
        // CSV変換オプションが有効な場合
        if (options.convertCsv) {
          console.log('\n\nステップ6: CSVファイルに変換');
          const converter = new JsonToCsvConverter();
          try {
            const csvPath = await converter.convert(paymentResult.filePath);
            console.log(`✅ CSV変換が完了しました`);
            console.log(`CSV保存先: ${csvPath}`);
          } catch (error) {
            console.error('CSV変換エラー:', error.message);
          }
        }
      } else {
        console.error('\n決済情報の収集中にエラーが発生しました');
      }
    }
    
    // 処理完了後の待機
    if (!options.paymentInfo) {
      console.log('\n5秒後に終了します...');
      await delay(5000);
    }
    
    // ブラウザを閉じる
    if (scraper) {
      await scraper.close();
      console.log('\nブラウザを閉じました');
    }
    console.log('✅ すべての処理が完了しました');
    
  } catch (error) {
    console.error('\n予期しないエラーが発生しました:', error);
    // エラー時もブラウザを確実に閉じる
    if (scraper) {
      try {
        await scraper.close();
      } catch (e) {
        // クローズエラーは無視
      }
    }
    process.exit(1);
  }
}

// コマンドライン引数の処理
function parseArguments() {
  const args = process.argv.slice(2);
  const options = {
    help: false,
    headless: process.env.HEADLESS === 'true',
    allPages: false,
    paymentInfo: false,
    inputFile: null,
    resumeIndex: 0,
    parallel: false,
    parallelCount: 3,
    fastMode: false,
    batchLimit: null,
    convertCsv: false,
    skipMidMapping: false
  };
  
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    switch (arg) {
      case '--help':
      case '-h':
        options.help = true;
        break;
      case '--show':
      case '-s':
        options.headless = false;
        break;
      case '--headless':
        options.headless = true;
        break;
      case '--all-pages':
      case '-a':
        options.allPages = true;
        break;
      case '--payment-info':
      case '-p':
        options.paymentInfo = true;
        break;
      case '--input-file':
      case '-i':
        if (i + 1 < args.length) {
          options.inputFile = args[++i];
        }
        break;
      case '--resume-index':
      case '-r':
        if (i + 1 < args.length) {
          const index = parseInt(args[++i], 10);
          if (!isNaN(index) && index >= 0) {
            options.resumeIndex = index;
          }
        }
        break;
      case '--parallel':
        options.parallel = true;
        break;
      case '--parallel-count':
      case '-pc':
        if (i + 1 < args.length) {
          const count = parseInt(args[++i], 10);
          if (!isNaN(count) && count > 0 && count <= 10) {
            options.parallelCount = count;
            options.parallel = true; // 自動的に並列モードを有効化
          }
        }
        break;
      case '--fast':
      case '-f':
        options.fastMode = true;
        break;
      case '--batch-limit':
      case '-b':
        if (i + 1 < args.length) {
          const limit = parseInt(args[++i], 10);
          if (!isNaN(limit) && limit > 0) {
            options.batchLimit = limit;
          }
        }
        break;
      case '--convert-csv':
      case '-c':
        options.convertCsv = true;
        break;
      case '--skip-mid-mapping':
      case '-sm':
        options.skipMidMapping = true;
        break;
    }
  }
  
  return options;
}

// ヘルプメッセージの表示
function showHelp() {
  console.log(`
VPay店舗管理システム

使用方法:
  node src/main.js [オプション]

基本オプション:
  -h, --help          このヘルプメッセージを表示
  -s, --show          ブラウザを表示して実行（デバッグ用）
  --headless          ヘッドレスモードで実行（デフォルト）
  -a, --all-pages     すべてのページから店舗情報を抽出
  -p, --payment-info  店舗情報取得後、決済情報も収集
  -i, --input-file <file>     既存の店舗JSONファイルから決済情報を収集
  -r, --resume-index <rowIndex>  指定したrowIndexから処理を再開
  -sm, --skip-mid-mapping     MIDと通貨の対応表作成をスキップ

高速化オプション:
  --parallel          決済情報をタブ並列処理で収集（3タブ、再ログイン不要）
  -pc, --parallel-count <n>   並列タブ数を指定（1-10、デフォルト: 3）
  -f, --fast          高速モード（待機時間を短縮）
  -b, --batch-limit <n>       処理するバッチ数を制限（テスト用）
  -c, --convert-csv   決済情報収集後、自動的にCSVファイルに変換

環境変数:
  VPAY_LOGIN_ID       VPayログインID（必須）
  VPAY_LOGIN_PASSWORD VPayログインパスワード（必須）
  HEADLESS           デフォルトのブラウザ表示設定（true/false）

例:
  # 現在のページのみから抽出（デフォルト、MID通貨マッピングも作成）
  node src/main.js

  # すべてのページから抽出
  node src/main.js --all-pages

  # 全ページから抽出して決済情報も収集
  node src/main.js --all-pages --payment-info

  # MID通貨マッピング作成をスキップして店舗情報のみ抽出
  node src/main.js --skip-mid-mapping

  # 決済情報をタブ並列処理で高速収集（5タブ、再ログイン不要）
  node src/main.js --input-file output/stores-2025-07-04.json --payment-info --parallel-count 5

  # 高速モードで逐次処理
  node src/main.js --input-file output/stores-2025-07-04.json --payment-info --fast

  # rowIndex 100の店舗から処理を再開
  node src/main.js --input-file output/stores-2025-07-04.json --payment-info --resume-index 100

  # 2バッチのみ処理してCSVに変換（テスト用）
  node src/main.js --input-file output/stores-2025-07-04.json --payment-info --parallel --batch-limit 2 --convert-csv
`);
}

// メイン処理の実行  
if (process.argv[1] && import.meta.url === new URL(process.argv[1], 'file:').href) {
  const options = parseArguments();
  
  if (options.help) {
    showHelp();
    process.exit(0);
  }
  
  // 環境変数の設定を反映
  if (!options.headless) {
    process.env.HEADLESS = 'false';
  }
  
  main(options).catch(error => {
    console.error('致命的なエラー:', error);
    process.exit(1);
  });
}