import type { MejaDetail } from "@/contracts/meja";
import { namaItemChallenge } from "./challenge-preview-data";
import { alasanKontenTerkunci, butuhTopikChallenge, labelAktivitas } from "./jadwal-meja";
import styles from "./challenge.module.css";
import review from "./review-meja.module.css";

export function StatusKontenChallenge({ meja, segmen, waktu, onOpen }: {
  meja: MejaDetail;
  segmen: MejaDetail["segmen"][number];
  waktu: number;
  onOpen: () => void;
}) {
  if (!butuhTopikChallenge(segmen.aktivitas)) return null;
  const terkunci = alasanKontenTerkunci(meja, segmen.status, waktu);
  const siap = segmen.jumlahKonten > 0;
  const nama = namaItemChallenge[segmen.aktivitas];
  const aksi = terkunci ? "Lihat konten" : siap ? "Ubah konten" : "Buat konten";
  return (
    <div className={styles.tahap}>
      <strong className={styles.status} data-state={terkunci ? "terkunci" : siap ? "siap" : "kosong"}>
        {terkunci ? "Terkunci" : siap ? "Konten siap" : "Belum ada konten"}
      </strong>
      {siap ? <small>{segmen.jumlahKonten} {nama}</small> : <small>{terkunci ? "Belum ada konten. " : ""}Segmen tetap dapat berjalan dengan pengatur waktu.</small>}
      <button type="button" className={review.secondary}
        aria-label={`${aksi} ${labelAktivitas[segmen.aktivitas]} · segmen ${segmen.urutan}`} onClick={onOpen}>
        {aksi}
      </button>
    </div>
  );
}
