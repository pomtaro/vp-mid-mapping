import { loginToVPay } from './vpay/login.js';
import { createMidCurrencyMapping } from './vpay/mid-currency-mapping.js';
import { delay } from '../utils/helpers.js';
import dotenv from 'dotenv';

dotenv.config();

/**
 * MIDと通貨マッピング機能のテスト実行
 */
async function testMidCurrencyMapping(options = {}) {
  console.log('=== MIDと通貨マッピング機能テスト ===');
  console.log(`実行時刻: ${new Date().toLocaleString('ja-JP')}`);
  console.log('=========================================\n');
  
  let scraper = null;
  
  try {
    // ステップ1: VPayにログイン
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
    
    // ステップ2: MIDと通貨のマッピングを作成
    console.log('ステップ2: MIDと通貨のマッピングを作成');
    const mappingResult = await createMidCurrencyMapping(scraper);
    
    if (!mappingResult.success) {
      console.error('\nMIDと通貨のマッピング作成に失敗しました');
      process.exit(1);
    }
    
    console.log(`\n✅ MIDと通貨のマッピング作成が完了しました`);
    console.log(`抽出件数: ${mappingResult.totalCount}件`);
    console.log(`保存先: ${mappingResult.filePath}`);
    
    // 抽出したデータの一部を表示（最初の5件）
    if (mappingResult.mappings && mappingResult.mappings.length > 0) {
      console.log('\n--- 抽出されたマッピングデータ（最初の5件）---');
      const displayCount = Math.min(5, mappingResult.mappings.length);
      for (let i = 0; i < displayCount; i++) {
        const mapping = mappingResult.mappings[i];
        console.log(`${i + 1}. MID: ${mapping.mid} -> 通貨: ${mapping.currency}`);
      }
      
      if (mappingResult.mappings.length > 5) {
        console.log(`... 他 ${mappingResult.mappings.length - 5} 件`);
      }
      console.log('---------------------------------------\n');
    }
    
    // 処理完了後の待機
    console.log('5秒後に終了します...');
    await delay(5000);
    
    // ブラウザを閉じる
    if (scraper) {
      await scraper.close();
      console.log('ブラウザを閉じました');
    }
    console.log('✅ テストが完了しました');
    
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
    headless: process.env.HEADLESS === 'true'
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
    }
  }
  
  return options;
}

// ヘルプメッセージの表示
function showHelp() {
  console.log(`
MIDと通貨マッピング機能テスト

使用方法:
  node src/test-mid-currency.js [オプション]

オプション:
  -h, --help          このヘルプメッセージを表示
  -s, --show          ブラウザを表示して実行（デバッグ用）
  --headless          ヘッドレスモードで実行（デフォルト）

環境変数:
  VPAY_LOGIN_ID       VPayログインID（必須）
  VPAY_LOGIN_PASSWORD VPayログインパスワード（必須）
  HEADLESS           デフォルトのブラウザ表示設定（true/false）

例:
  # ヘッドレスモードで実行（デフォルト）
  node src/test-mid-currency.js

  # ブラウザを表示して実行（デバッグ用）
  node src/test-mid-currency.js --show
`);
}

// メイン処理の実行
if (import.meta.url === `file://${process.argv[1]}`) {
  const options = parseArguments();
  
  if (options.help) {
    showHelp();
    process.exit(0);
  }
  
  // 環境変数の設定を反映
  if (!options.headless) {
    process.env.HEADLESS = 'false';
  }
  
  testMidCurrencyMapping(options).catch(error => {
    console.error('致命的なエラー:', error);
    process.exit(1);
  });
}