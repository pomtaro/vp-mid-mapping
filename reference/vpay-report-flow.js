require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const browserManager = require('./utils/browser');
const loginToVPay = require('./auth/login');
const exportMonthlyCsv = require('./pages/export-monthly-csv');

/**
 * コマンドライン引数を解析
 */
function parseArguments() {
  const args = process.argv.slice(2);
  let startDate = null;
  let endDate = null;
  
  if (args.length >= 1) {
    // 最初の引数を開始日として解析 (YYYYMMDD)
    if (args[0].match(/^\d{8}$/)) {
      const year = args[0].substring(0, 4);
      const month = args[0].substring(4, 6);
      const day = args[0].substring(6, 8);
      startDate = `${year}/${month}/${day}`;
    }
  }
  
  if (args.length >= 2) {
    // 2番目の引数を終了日として解析 (YYYYMMDD)
    if (args[1].match(/^\d{8}$/)) {
      const year = args[1].substring(0, 4);
      const month = args[1].substring(4, 6);
      const day = args[1].substring(6, 8);
      endDate = `${year}/${month}/${day}`;
    }
  }
  
  return { startDate, endDate };
}

/**
 * VPayにログインして月次CSVレポートをエクスポートする完全なフロー
 */
async function main() {
  try {
    console.log('=== VPayレポートアクセスフロー開始 ===\n');
    
    // コマンドライン引数を解析
    const { startDate, endDate } = parseArguments();
    if (startDate || endDate) {
      console.log(`日付範囲:`);
      if (startDate) console.log(`  開始日: ${startDate}`);
      if (endDate) console.log(`  終了日: ${endDate}`);
      console.log('');
    }
    
    // ログイン処理（ブラウザは閉じない）
    const loginResult = await loginToVPay(false);
    
    if (!loginResult.success) {
      console.error('ログインに失敗しました');
      return;
    }
    
    console.log('\n=== 月次CSVエクスポート処理 ===\n');
    
    // 月次CSVエクスポート処理（日付引数を渡す）
    const reportSuccess = await exportMonthlyCsv(loginResult.page, startDate, endDate);
    
    if (!reportSuccess) {
      console.error('CSVエクスポートに失敗しました');
    } else {
      console.log('\n✅ すべての処理が正常に完了しました');
    }
    
  } catch (error) {
    console.error('エラーが発生しました:', error);
  } finally {
    // ブラウザを閉じる
    //await browserManager.close();
    console.log('\n=== フロー終了 ===');
  }
}

// スクリプトを実行
if (require.main === module) {
  main();
}