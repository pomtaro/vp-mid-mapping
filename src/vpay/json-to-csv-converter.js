import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class JsonToCsvConverter {
  constructor() {
    this.projectRoot = path.resolve(__dirname, '../../');
    this.outputDir = path.join(this.projectRoot, 'output');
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
   * 店舗データからMID情報を抽出してCSV行に変換
   * @param {Object} store - 店舗データ
   * @returns {Array} CSV行の配列
   */
  extractMidsFromStore(store) {
    const rows = [];
    const { store_name, store_status } = store;

    // VISA MIDsを処理
    if (store.visa_mids && typeof store.visa_mids === 'object') {
      Object.values(store.visa_mids).forEach(mid => {
        if (mid) {
          rows.push({
            mid,
            store_name,
            store_status
          });
        }
      });
    }

    // Master MIDsを処理
    if (store.master_mids && typeof store.master_mids === 'object') {
      Object.values(store.master_mids).forEach(mid => {
        if (mid) {
          rows.push({
            mid,
            store_name,
            store_status
          });
        }
      });
    }

    // JCB MIDsを処理
    if (store.jcb_mids && typeof store.jcb_mids === 'object') {
      Object.values(store.jcb_mids).forEach(mid => {
        if (mid) {
          rows.push({
            mid,
            store_name,
            store_status
          });
        }
      });
    }

    return rows;
  }

  /**
   * JSON配列をCSV形式に変換
   * @param {Array} data - 変換するデータの配列
   * @returns {string} CSV形式の文字列
   */
  convertToCSV(data) {
    if (!data || data.length === 0) {
      return 'mid,store_name,store_status\n';
    }

    // ヘッダー行
    const headers = ['mid', 'store_name', 'store_status'];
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
      
      // store_statusごとの集計
      const statusCount = {};
      allRows.forEach(row => {
        statusCount[row.store_status] = (statusCount[row.store_status] || 0) + 1;
      });
      console.log('\nステータス別MID数:');
      Object.entries(statusCount).forEach(([status, count]) => {
        console.log(`  ${status}: ${count}件`);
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