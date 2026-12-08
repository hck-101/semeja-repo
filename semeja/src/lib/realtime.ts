import "server-only";
import { MejaRealtimeEvent } from "@/contracts/meja";
import { supabaseAdmin } from "@/lib/supabase-admin";

/**
 * Kirim event ke channel Broadcast `meja:<id>` lewat REST, jadi route tidak perlu membuka websocket.
 * Nama event Broadcast = `tipe`, supaya klien bisa mendengarkan satu jenis event saja.
 *
 * Dipanggil SETELAH database berhasil diubah. Kegagalan kirim tidak membatalkan aksi: data sudah tersimpan dan
 * klien yang tertinggal event mengambil keadaan terbaru lewat GET saat tersambung ulang.
 */
export async function siarkanKeMeja(mejaId: string, event: MejaRealtimeEvent): Promise<boolean> {
  const payload = MejaRealtimeEvent.parse(event);
  const channel = supabaseAdmin.channel(`meja:${mejaId}`);
  try {
    const hasil = await channel.httpSend(payload.tipe, payload);
    if (!hasil.success) console.error(`Broadcast ${payload.tipe} ke meja:${mejaId} gagal (${hasil.status}): ${hasil.error}`);
    return hasil.success;
  } catch (error) {
    console.error(`Broadcast ${payload.tipe} ke meja:${mejaId} gagal`, error);
    return false;
  } finally {
    await supabaseAdmin.removeChannel(channel);
  }
}
