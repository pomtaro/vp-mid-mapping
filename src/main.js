import { loginToVPay } from './vpay/login.js';
import { accessStoreList } from './vpay/store-list.js';
import { extractStoreTable } from './vpay/store-table-extractor.js';
import { delay } from '../utils/helpers.js';
import dotenv from 'dotenv';

dotenv.config();

/**
 * メイン実行関数
 */
async function main() {
  console.log('=== VPay店舗管理システム ===');
  console.log(`実行時刻: ${new Date().toLocaleString('ja-JP')}`);
  console.log('================================\n');
  
  let scraper = null;
  
  try {
    // ステップ1: ログイン
    console.log('ステップ1: VPayにログイン');
    const loginResult = await loginToVPay({
      headless: process.env.HEADLESS === 'true',
      timeout: 180000  // 3分のタイムアウト
    });
    
    if (!loginResult.success) {
      console.error('\nログインに失敗しました');
      process.exit(1);
    }
    
    scraper = loginResult.scraper;
    console.log('✅ ログイン完了\n');
    
    // ステップ2: 店舗一覧ページにアクセス
    console.log('ステップ2: 店舗一覧ページにアクセス');
    const storeListSuccess = await accessStoreList(scraper);
    
    if (!storeListSuccess) {
      console.error('\n店舗一覧ページへのアクセスに失敗しました');
      process.exit(1);
    }
    
    console.log('✅ 店舗一覧ページアクセス完了\n');
    
    // ステップ3: 店舗テーブル情報を抽出
    console.log('ステップ3: 店舗テーブル情報を抽出');
    const extractResult = await extractStoreTable(scraper);
    
    if (!extractResult.success) {
      console.error('\n店舗情報の抽出に失敗しました');
    } else {
      console.log(`✅ ${extractResult.stores.length}件の店舗情報を抽出しました\n`);
      
      // 抽出したデータをファイルに保存
      if (extractResult.stores.length > 0) {
        const fs = await import('fs/promises');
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
        } catch (error) {
          console.error('ファイル保存エラー:', error.message);
        }
      }
    }
    
    // デモ用：5秒間待機
    console.log('\n5秒後に終了します...');
    await delay(5000);
    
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
    headless: process.env.HEADLESS === 'true'
  };
  
  for (const arg of args) {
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
VPay店舗管理システム

使用方法:
  node src/main.js [オプション]

オプション:
  -h, --help      このヘルプメッセージを表示
  -s, --show      ブラウザを表示して実行（デバッグ用）
  --headless      ヘッドレスモードで実行（デフォルト）

環境変数:
  VPAY_LOGIN_ID       VPayログインID（必須）
  VPAY_LOGIN_PASSWORD VPayログインパスワード（必須）
  HEADLESS           デフォルトのブラウザ表示設定（true/false）

例:
  # ヘッドレスモードで実行
  node src/main.js

  # ブラウザを表示して実行
  node src/main.js --show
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
  
  main().catch(error => {
    console.error('致命的なエラー:', error);
    process.exit(1);
  });
}