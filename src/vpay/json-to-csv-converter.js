import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class JsonToCsvConverter {
  constructor() {
    this.projectRoot = path.resolve(__dirname, '../../');
    this.outputDir = path.join(this.projectRoot, 'output');
    this.midCurrencyLookup = null;
  }

  /**
   * JSONファイルを読み込む
   * @param {string} filePath - JSONファイルのパス
   * @returns {Object} パース済みのJSONオブジェクト
   */
  async readJsonFile(filePath) {
    try {
      const absolutePath = path.isAbsolute(filePath) 
        ? filePath 
        : path.join(this.projectRoot, filePath);
      
      const jsonContent = await fs.readFile(absolutePath, 'utf-8');
      return JSON.parse(jsonContent);
    } catch (error) {
      console.error(`JSONファイルの読み込みエラー: ${error.message}`);
      throw error;
    }
  }

  /**
   * MID通貨マッピングファイルを読み込む
   * @returns {Object|null} MIDと通貨のlookupオブジェクト
   */
  async loadMidCurrencyMapping() {
    try {
      // outputディレクトリから最新のmid-currency-mappingファイルを検索
      const files = await fs.readdir(this.outputDir);
      const mappingFiles = files.filter(file => 
        file.startsWith('mid-currency-mapping-') && file.endsWith('.json')
      );
      
      if (mappingFiles.length === 0) {
        console.warn('MID通貨マッピングファイルが見つかりません。currencyは空文字になります。');
        return null;
      }
      
      // 最新のファイルを選択（ファイル名でソート）
      const latestFile = mappingFiles.sort().pop();
      const filePath = path.join(this.outputDir, latestFile);
      
      console.log(`MID通貨マッピングを読み込み中: ${latestFile}`);
      const mappingData = await this.readJsonFile(filePath);
      
      if (mappingData.lookup) {
        this.midCurrencyLookup = mappingData.lookup;
        console.log(`✅ ${Object.keys(mappingData.lookup).length}件のMID通貨マッピングを読み込みました`);
        return mappingData.lookup;
      } else {
        console.warn('MID通貨マッピングファイルにlookupオブジェクトが見つかりません');
        return null;
      }
      
    } catch (error) {
      console.error(`MID通貨マッピングの読み込みエラー: ${error.message}`);
      return null;
    }
  }

  /**
   * MIDテキストから数字部分を抽出
   * @param {string} midText - MIDテキスト（例: "mid(814): WP-EPISALON-VM"）
   * @returns {string|null} MID数字部分
   */
  extractMidNumber(midText) {
    if (!midText || typeof midText !== 'string') {
      return null;
    }
    
    const match = midText.match(/mid\((\d+)\)/);
    return match ? match[1] : null;
  }

  /**
   * MIDのキー名からブランドを判定
   * @param {string} key - MIDのキー名（例: "visa_mid_0"）
   * @returns {string} ブランド名
   */
  getBrand(key) {
    if (!key || typeof key !== 'string') {
      return 'UNKNOWN';
    }
    
    const keyLower = key.toLowerCase();
    if (keyLower.includes('visa')) return 'VISA';
    if (keyLower.includes('master')) return 'MASTER';
    if (keyLower.includes('jcb')) return 'JCB';
    return 'UNKNOWN';
  }

  /**
   * MID数字から通貨を取得
   * @param {string} midNumber - MID数字
   * @returns {string} 通貨コード
   */
  getCurrency(midNumber) {
    if (!this.midCurrencyLookup || !midNumber) {
      return '';
    }
    
    return this.midCurrencyLookup[midNumber] || '';
  }

  /**
   * 店舗データからMID情報を抽出してCSV行に変換
   * @param {Object} store - 店舗データ
   * @returns {Array} CSV行の配列
   */
  extractMidsFromStore(store) {
    const rows = [];
    const { store_id, store_name, store_status } = store;

    // 各ブランドのMIDsを処理する共通関数
    const processMids = (midsObj, brandPrefix) => {
      if (midsObj && typeof midsObj === 'object') {
        Object.entries(midsObj).forEach(([key, midData]) => {
          if (midData) {
            const brand = this.getBrand(key);
            let midText, midStatus;
            
            // 新しいオブジェクト形式に対応
            if (typeof midData === 'object' && midData.mid) {
              midText = midData.mid;
              midStatus = midData.status || '';
            } else {
              // 後方互換性のため文字列形式もサポート
              midText = midData;
              midStatus = '';
            }
            
            const midNumber = this.extractMidNumber(midText);
            const currency = this.getCurrency(midNumber);
            
            rows.push({
              mid: midText,
              mid_status: midStatus,
              store_id: store_id || '',
              store_name: store_name || '',
              store_status: store_status || '',
              brand: brand,
              currency: currency
            });
          }
        });
      }
    };

    // 各ブランドのMIDsを処理
    processMids(store.visa_mids, 'visa');
    processMids(store.master_mids, 'master');
    processMids(store.jcb_mids, 'jcb');

    return rows;
  }

  /**
   * JSON配列をCSV形式に変換
   * @param {Array} data - 変換するデータの配列
   * @returns {string} CSV形式の文字列
   */
  convertToCSV(data) {
    if (!data || data.length === 0) {
      return 'mid,mid_status,store_id,store_name,store_status,brand,currency\n';
    }

    // ヘッダー行
    const headers = ['mid', 'mid_status', 'store_id', 'store_name', 'store_status', 'brand', 'currency'];
    const csvRows = [headers.join(',')];

    // データ行
    data.forEach(row => {
      const values = headers.map(header => {
        const value = row[header] || '';
        // カンマや改行、ダブルクォートを含む場合はダブルクォートで囲む
        if (value.includes(',') || value.includes('\n') || value.includes('"')) {
          return `"${value.replace(/"/g, '""')}"`;
        }
        return value;
      });
      csvRows.push(values.join(','));
    });

    return csvRows.join('\n');
  }

  /**
   * CSVをファイルに保存（UTF-8 BOM付き）
   * @param {string} csvContent - CSV内容
   * @param {string} fileName - 出力ファイル名
   */
  async saveCSV(csvContent, fileName) {
    try {
      // UTF-8 BOM
      const BOM = '\ufeff';
      const outputPath = path.join(this.outputDir, fileName);
      
      // ディレクトリが存在しない場合は作成
      await fs.mkdir(this.outputDir, { recursive: true });
      
      // BOM付きでファイルに書き込み
      await fs.writeFile(outputPath, BOM + csvContent, 'utf-8');
      
      console.log(`CSVファイルを保存しました: ${outputPath}`);
      return outputPath;
    } catch (error) {
      console.error(`CSVファイルの保存エラー: ${error.message}`);
      throw error;
    }
  }

  /**
   * メイン処理：JSONファイルを読み込んでCSVに変換
   * @param {string} inputFile - 入力JSONファイルのパス
   * @param {string} [outputFile] - 出力CSVファイル名（省略時は自動生成）
   */
  async convert(inputFile, outputFile) {
    try {
      console.log('JSONファイルを読み込み中...');
      const jsonData = await this.readJsonFile(inputFile);
      
      if (!jsonData.results || !Array.isArray(jsonData.results)) {
        throw new Error('JSONファイルにresults配列が見つかりません');
      }

      // MID通貨マッピングを読み込み
      await this.loadMidCurrencyMapping();

      console.log(`${jsonData.results.length}件の店舗データを処理中...`);
      
      // 全店舗のMIDデータを抽出
      const allRows = [];
      for (const store of jsonData.results) {
        const rows = this.extractMidsFromStore(store);
        allRows.push(...rows);
      }

      console.log(`${allRows.length}件のMIDデータを抽出しました`);

      // CSV形式に変換
      const csvContent = this.convertToCSV(allRows);

      // ファイル名を生成（指定がない場合）
      if (!outputFile) {
        const date = new Date().toISOString().split('T')[0];
        outputFile = `mid-mapping-${date}.csv`;
      }

      // CSVファイルとして保存
      const savedPath = await this.saveCSV(csvContent, outputFile);
      
      // 統計情報を表示
      console.log('\n=== 処理完了 ===');
      console.log(`処理した店舗数: ${jsonData.results.length}`);
      console.log(`抽出したMID数: ${allRows.length}`);
      console.log(`出力ファイル: ${savedPath}`);
      
      // 統計情報の集計
      const statusCount = {};
      const midStatusCount = {};
      const brandCount = {};
      const currencyCount = {};
      
      allRows.forEach(row => {
        statusCount[row.store_status] = (statusCount[row.store_status] || 0) + 1;
        midStatusCount[row.mid_status] = (midStatusCount[row.mid_status] || 0) + 1;
        brandCount[row.brand] = (brandCount[row.brand] || 0) + 1;
        currencyCount[row.currency] = (currencyCount[row.currency] || 0) + 1;
      });
      
      console.log('\n店舗ステータス別MID数:');
      Object.entries(statusCount).forEach(([status, count]) => {
        console.log(`  ${status}: ${count}件`);
      });
      
      console.log('\nMIDステータス別MID数:');
      Object.entries(midStatusCount).forEach(([midStatus, count]) => {
        console.log(`  ${midStatus || '不明'}: ${count}件`);
      });
      
      console.log('\nブランド別MID数:');
      Object.entries(brandCount).forEach(([brand, count]) => {
        console.log(`  ${brand}: ${count}件`);
      });
      
      console.log('\n通貨別MID数:');
      Object.entries(currencyCount).forEach(([currency, count]) => {
        console.log(`  ${currency || '不明'}: ${count}件`);
      });

      return savedPath;
    } catch (error) {
      console.error(`変換処理エラー: ${error.message}`);
      throw error;
    }
  }
}

// コマンドラインから実行された場合
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const converter = new JsonToCsvConverter();
  const inputFile = process.argv[2] || 'output/payment-info-tabs-2025-08-06.json';
  const outputFile = process.argv[3];
  
  converter.convert(inputFile, outputFile)
    .then(() => {
      console.log('\n変換が正常に完了しました');
      process.exit(0);
    })
    .catch(error => {
      console.error('\n変換中にエラーが発生しました:', error);
      process.exit(1);
    });
}

export default JsonToCsvConverter;