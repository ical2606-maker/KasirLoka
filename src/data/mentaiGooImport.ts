import { parseMentaiGooCsvFiles, ParsedMentaiGooDataset } from '../utils/mentaiGooCsvParser';

const CASHFLOW_CSV_URL =
  '/assets/aistudio/Cashflow__Penjualan___KPI_Mentai_Goo_850db6f5';
const STOCK_CSV_URL =
  '/assets/aistudio/Manajemen_Stok___Resep_-_Mentai_Goo_ba25b803';

export async function loadUploadedMentaiGooReports(): Promise<ParsedMentaiGooDataset> {
  const [cfRes, stRes] = await Promise.all([
    fetch(CASHFLOW_CSV_URL),
    fetch(STOCK_CSV_URL),
  ]);
  if (!cfRes.ok || !stRes.ok) {
    throw new Error('Gagal membaca file laporan Mentai Goo yang diunggah.');
  }
  const [cfText, stText] = await Promise.all([cfRes.text(), stRes.text()]);
  return parseMentaiGooCsvFiles(cfText, stText);
}
