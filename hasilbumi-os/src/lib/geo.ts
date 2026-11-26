// Koordinat kota/kabupaten yang sering dipakai (fallback bila lat/lng kontak kosong).
export const CITY_COORDS: Record<string, [number, number]> = {
  palu: [-0.8917, 119.8707], donggala: [-0.6788, 119.7456], parigi: [-0.8213, 120.1729], poso: [-1.3962, 120.7524],
  luwuk: [-0.9516, 122.7875], toli: [1.0353, 120.8128], tolitoli: [1.0353, 120.8128], buol: [1.1681, 121.4372],
  morowali: [-2.6956, 121.9022], ampana: [-0.8667, 121.5833], banggai: [-1.5964, 123.5022],
  makassar: [-5.1477, 119.4327], kendari: [-3.9985, 122.5129], manado: [1.4748, 124.8421], gorontalo: [0.5435, 123.0568],
  mamuju: [-2.6747, 118.8875], bitung: [1.4404, 125.1217], baubau: [-5.4703, 122.6036],
  atambua: [-9.1061, 124.8925], kupang: [-10.1772, 123.607], ende: [-8.8432, 121.6623], maumere: [-8.6199, 122.2111],
  flores: [-8.6574, 121.0794], sumba: [-9.6993, 119.9741], bima: [-8.4606, 118.7267], mataram: [-8.5833, 116.1167],
  ambon: [-3.6954, 128.1814], ternate: [0.7893, 127.3772], sorong: [-0.8762, 131.2558], jayapura: [-2.5337, 140.7181],
  surabaya: [-7.2575, 112.7521], semarang: [-6.9667, 110.4167], jakarta: [-6.2088, 106.8456], bandung: [-6.9175, 107.6191],
  kudus: [-6.8048, 110.8405], kediri: [-7.848, 112.0178], malang: [-7.9666, 112.6326], yogyakarta: [-7.7956, 110.3695],
  denpasar: [-8.6705, 115.2126], medan: [3.5952, 98.6722], balikpapan: [-1.2379, 116.8529], samarinda: [-0.5022, 117.1536],
  banjarmasin: [-3.3186, 114.5944], pontianak: [-0.0263, 109.3425], lampung: [-5.4292, 105.2625], palembang: [-2.9761, 104.7754],
  dili: [-8.5569, 125.5603], singapura: [1.3521, 103.8198], singapore: [1.3521, 103.8198], vietnam: [10.8231, 106.6297],
  india: [19.076, 72.8777], "ho chi minh": [10.8231, 106.6297],
};

export function guessCoords(text: string | null | undefined): [number, number] | null {
  if (!text) return null;
  const t = text.toLowerCase();
  for (const [k, v] of Object.entries(CITY_COORDS)) if (t.includes(k)) return v;
  if (t.includes("sulawesi tengah") || t.includes("sulteng")) return CITY_COORDS.palu;
  if (t.includes("sulawesi selatan") || t.includes("sulsel")) return CITY_COORDS.makassar;
  if (t.includes("ntt")) return CITY_COORDS.kupang;
  return null;
}

export type GeoPoint = { id: string; name: string; kind: "gudang" | "supplier" | "pembeli" | "tujuan"; lat: number; lng: number; sub?: string };
export type GeoArc = { from: [number, number]; to: [number, number]; label: string; status: string };
