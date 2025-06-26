import { loginToVPay } from '../vpay/login.js';

/**
 * VPayログインのサンプル実行
 */
async function main() {
  console.log('=== VPayログインサンプル ===\n');
  
  // ログイン実行
  const result = await loginToVPay({
    headless: false,  // ブラウザを表示
    timeout: 120000   // 2分のタイムアウト
  });
  
  if (result.success) {
    console.log('\n✅ ログインに成功しました');
    console.log('スクレイパーインスタンスが利用可能です');
    
    // ここで追加の処理を実行できます
    // 例: ページのスクリーンショットを撮る
    try {
      await result.scraper.screenshot('vpay-logged-in.png');
      console.log('スクリーンショットを保存しました');
    } catch (error) {
      console.error('スクリーンショットの保存に失敗:', error.message);
    }
    
    // 10秒待機してから終了
    console.log('\n10秒後にブラウザを閉じます...');
    await new Promise(resolve => setTimeout(resolve, 10000));
    
    // ブラウザを閉じる
    await result.scraper.close();
    console.log('ブラウザを閉じました');
    
  } else {
    console.log('\n❌ ログインに失敗しました');
    process.exit(1);
  }
}

// 直接実行された場合
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(error => {
    console.error('予期しないエラー:', error);
    process.exit(1);
  });
}