export const descriptions = {
  INVALID_AMOUNT: 'Masukkan rupiah bulat yang valid, tanpa pecahan.',
  INVALID_DATE: 'Periksa tanggal. Gunakan tanggal yang benar.',
  INVALID_NAME: 'Isi nama atau keterangan yang diperlukan.',
  INCOMPLETE: 'Lengkapi data yang diminta dahulu.',
  PARTS_MISMATCH: 'Sesuaikan rincian dengan nilai tagihan resmi.',
  PROFILE_MISMATCH: 'Catatan ini milik profil lain. Periksa profil aktif.',
  OVER_ALLOCATED: 'Jumlah bagian melebihi saldo rekening.',
  INSUFFICIENT_FUNDS: 'Saldo bagian ini belum cukup. Periksa rekening.',
  OVERPAYMENT: 'Nominal melebihi sisa yang belum dibayar.',
  SOURCE_MISMATCH: 'Pilih rekening yang sesuai dengan sumber tagihan.',
  RECONCILIATION_REQUIRED: 'Cocokkan saldo rekening ini dahulu.',
  STALE_REVISION: 'Data berubah di tab lain. Muat ulang dan periksa sebelum menyimpan.',
  DUPLICATE_CONFLICT: 'Pencatatan ini sudah pernah diproses. Periksa riwayat.',
  STALE_ORDER: 'Daftar tagihan berubah. Tinjau kembali urutan bayar.',
  STORAGE_UNAVAILABLE: 'Penyimpanan aman tidak tersedia. Gunakan peramban utama melalui HTTPS atau localhost.',
  QUOTA_EXCEEDED: 'Perubahan belum tersimpan. Ruang perangkat tidak cukup. Buat cadangan sebelum membebaskan ruang.',
  WRITE_FAILED: 'Perubahan belum tersimpan. Periksa penyimpanan perangkat.',
  LOCKED: 'Buka kembali catatan dengan sandi lokal.',
  INVALID_BACKUP: 'Cadangan belum bisa dibuka. Periksa sandi dan berkas.',
  UNSUPPORTED_VERSION: 'Versi berkas ini belum didukung. Catatan yang ada tetap utuh.',
  FILE_TOO_LARGE: 'Ukuran melebihi batas aman 32 MiB. Catatan sebelumnya tetap bisa dicadangkan.',
  INVALID_PASSWORD: 'Gunakan frasa sandi sepanjang 15 sampai 128 karakter.',
  INVALID_BOOK: 'Catatan belum bisa dibuka. Periksa sandi lokal dan peramban yang digunakan.',
} as const

export type ErrorCode = keyof typeof descriptions
export class DomainError extends Error {
  constructor(readonly code: ErrorCode, readonly detail?: string) { super(code) }
}
export function ensure(ok: unknown, code: ErrorCode, detail?: string): asserts ok {
  if (!ok) throw new DomainError(code, detail)
}
export function messageOf(error: unknown) {
  return error instanceof DomainError ? error.detail ?? descriptions[error.code] : descriptions.WRITE_FAILED
}
