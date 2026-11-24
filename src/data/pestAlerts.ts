import type {
  AppLanguage,
  ChiliVarietyId,
  LocalWeatherReport,
  OutbreakAlertTier,
  OutbreakSeverity,
  PestDiseaseCategory,
  RegionalOutbreakCluster,
  RegionalPestReport,
} from "../types";

export interface ChiliSentraRegion {
  id: string;
  labelId: string;
  labelEn: string;
  shortName: string;
  provinceId: string;
  provinceEn: string;
  lat: number;
  lng: number;
  defaultZoom: number;
}

export const CHILI_SENTRA_REGIONS: ChiliSentraRegion[] = [
  {
    id: "garut",
    labelId: "Cikajang, Garut (Jawa Barat)",
    labelEn: "Cikajang, Garut (West Java)",
    shortName: "Garut",
    provinceId: "Jawa Barat",
    provinceEn: "West Java",
    lat: -7.367,
    lng: 107.798,
    defaultZoom: 11,
  },
  {
    id: "brebes",
    labelId: "Brebes (Jawa Tengah)",
    labelEn: "Brebes (Central Java)",
    shortName: "Brebes",
    provinceId: "Jawa Tengah",
    provinceEn: "Central Java",
    lat: -6.871,
    lng: 109.042,
    defaultZoom: 11,
  },
  {
    id: "kediri",
    labelId: "Pare, Kediri (Jawa Timur)",
    labelEn: "Pare, Kediri (East Java)",
    shortName: "Kediri",
    provinceId: "Jawa Timur",
    provinceEn: "East Java",
    lat: -7.768,
    lng: 112.196,
    defaultZoom: 11,
  },
  {
    id: "magelang",
    labelId: "Muntilan, Magelang (Jawa Tengah)",
    labelEn: "Muntilan, Magelang (Central Java)",
    shortName: "Magelang",
    provinceId: "Jawa Tengah",
    provinceEn: "Central Java",
    lat: -7.581,
    lng: 110.292,
    defaultZoom: 11,
  },
  {
    id: "karo",
    labelId: "Berastagi, Karo (Sumatera Utara)",
    labelEn: "Berastagi, Karo (North Sumatra)",
    shortName: "Karo",
    provinceId: "Sumatera Utara",
    provinceEn: "North Sumatra",
    lat: 3.196,
    lng: 98.508,
    defaultZoom: 11,
  },
  {
    id: "banyuwangi",
    labelId: "Wongsorejo, Banyuwangi (Jawa Timur)",
    labelEn: "Wongsorejo, Banyuwangi (East Java)",
    shortName: "Banyuwangi",
    provinceId: "Jawa Timur",
    provinceEn: "East Java",
    lat: -8.046,
    lng: 114.374,
    defaultZoom: 11,
  },
];

export const INDONESIA_OVERVIEW_CENTER = {
  lat: -5.2,
  lng: 107.5,
  zoom: 5,
};

export interface PestDiseaseMetadata {
  key: PestDiseaseCategory;
  shortCode: string;
  labelId: string;
  labelEn: string;
  pathogenId: string;
  pathogenEn: string;
  pinBg: string;
  pinBorder: string;
  pinGlyph: string;
  weatherDriver: "rain_humidity" | "heat_dry" | "mixed";
  preventionStepsId: string[];
  preventionStepsEn: string[];
}

export const PEST_DISEASE_META: Record<PestDiseaseCategory, PestDiseaseMetadata> = {
  anthracnose: {
    key: "anthracnose",
    shortCode: "PTK",
    labelId: "Antraknosa (Patek)",
    labelEn: "Anthracnose (Fruit Rot)",
    pathogenId: "Jamur Colletotrichum capsici",
    pathogenEn: "Colletotrichum fungus",
    pinBg: "#DC2626",
    pinBorder: "#991B1B",
    pinGlyph: "#FFFFFF",
    weatherDriver: "rain_humidity",
    preventionStepsId: [
      "Petik dan musnahkan buah berbercak patek di luar blok sebelum turun hujan.",
      "Bersihkan drainase bedengan agar percikan air tanah tidak naik ke tajuk bawah.",
      "Rotasi fungisida kontak (mankozeb / klorotalonil) dan sistemik sesuai dosis pada pagi cerah.",
    ],
    preventionStepsEn: [
      "Pick and remove sunken-spotted pods off-field before rainfall splashes spores.",
      "Clear furrow drainage to stop muddy rainwater splash onto lower fruiting branches.",
      "Rotate protectant and systemic fungicides only during dry morning spray windows.",
    ],
  },
  leaf_curl_virus: {
    key: "leaf_curl_virus",
    shortCode: "VRS",
    labelId: "Virus Kuning / Keriting (Begomovirus)",
    labelEn: "Yellow Leaf Curl Virus (Begomovirus)",
    pathogenId: "Begomovirus (vektor Kutu Kebul)",
    pathogenEn: "Begomovirus (Whitefly vector)",
    pinBg: "#D97706",
    pinBorder: "#92400E",
    pinGlyph: "#FFFFFF",
    weatherDriver: "heat_dry",
    preventionStepsId: [
      "Pasang 40–60 perangkap likat kuning/ha di pinggir blok arah datang angin.",
      "Cabut tanaman muda bergejala kuning mosaik berat lalu semprot insektisida vektor di sekitarnya.",
      "Tanam barrier jagung atau refugia bunga marigold di pematang lahan.",
    ],
    preventionStepsEn: [
      "Install 40–60 yellow sticky traps per hectare along upwind block borders.",
      "Rogue severely stunted young plants early and treat surrounding whitefly vectors.",
      "Maintain tall border crops (maize/marigold) to intercept incoming whitefly flights.",
    ],
  },
  cercospora: {
    key: "cercospora",
    shortCode: "CRC",
    labelId: "Bercak Daun Cercospora (Mata Katak)",
    labelEn: "Cercospora Frog-Eye Leaf Spot",
    pathogenId: "Jamur Cercospora capsici",
    pathogenEn: "Cercospora capsici fungus",
    pinBg: "#0284C7",
    pinBorder: "#075985",
    pinGlyph: "#FFFFFF",
    weatherDriver: "rain_humidity",
    preventionStepsId: [
      "Pangkas tunas air dan daun tua bagian bawah yang menyentuh mulsa untuk sirkulasi udara.",
      "Kumpulkan daun gugur berbercak agar sumber spora tidak bertahan di lorong bedengan.",
      "Cek ketajaman gejala di Dokter Tanaman sebelum menentukan jadwal semprot.",
    ],
    preventionStepsEn: [
      "Prune lower senescent leaves touching plastic mulch to open canopy airflow.",
      "Collect fallen spotted leaves from bed furrows to lower spore carry-over.",
      "Verify circular grey-centered spots in Plant Doctor before scheduling sprays.",
    ],
  },
  bacterial_wilt: {
    key: "bacterial_wilt",
    shortCode: "LYU",
    labelId: "Layu Bakteri (Ralstonia)",
    labelEn: "Bacterial Wilt (Ralstonia)",
    pathogenId: "Bakteri tanah Ralstonia solanacearum",
    pathogenEn: "Soil-borne Ralstonia bacteria",
    pinBg: "#7C3AED",
    pinBorder: "#5B21B6",
    pinGlyph: "#FFFFFF",
    weatherDriver: "rain_humidity",
    preventionStepsId: [
      "Cabut tanaman layu mendadak beserta tanah perakarannya dan beri kapur pertanian di lubang.",
      "Stop pengairan banjir lewat parit antarblok agar bakteri tidak mengalir ke tanaman sehat.",
      "Cuci bersih sepatu dan alat pangkas setelah melewati baris yang terinfeksi.",
    ],
    preventionStepsEn: [
      "Uproot acutely wilted plants with root soil and apply agricultural lime to the hole.",
      "Halt furrow flood irrigation downstream of infected rows to stop water-borne spread.",
      "Disinfect pruning shears and boots before entering healthy adjacent plots.",
    ],
  },
  thrips_mites: {
    key: "thrips_mites",
    shortCode: "THP",
    labelId: "Thrips & Tungau Pucuk",
    labelEn: "Thrips & Mites",
    pathogenId: "Thrips parvispinus & tungau kuning",
    pathogenEn: "Thrips parvispinus & broad mites",
    pinBg: "#EA580C",
    pinBorder: "#9A3412",
    pinGlyph: "#FFFFFF",
    weatherDriver: "heat_dry",
    preventionStepsId: [
      "Periksa balik daun pucuk dengan kaca pembesar tiap 3 hari saat cuaca panas kering.",
      "Semprot dengan nozzle menghadap ke atas agar mengenai koloni di bawah helai daun muda.",
      "Rotasi bahan aktif abamektin / spinosad dan hindari dosis berlebih yang memicu resistensi.",
    ],
    preventionStepsEn: [
      "Inspect shoot undersides with a hand lens every 3 days during warm dry spells.",
      "Angle spray nozzles upward to coat colonies sheltering beneath young curled leaves.",
      "Rotate active ingredients (spinosad / abamectin) to prevent field resistance.",
    ],
  },
  armyworm: {
    key: "armyworm",
    shortCode: "ULT",
    labelId: "Ulat Grayak & Penggerek Buah",
    labelEn: "Armyworm & Fruit Borer",
    pathogenId: "Larva Spodoptera / Helicoverpa",
    pathogenEn: "Spodoptera / Helicoverpa larvae",
    pinBg: "#0D9488",
    pinBorder: "#115E59",
    pinGlyph: "#FFFFFF",
    weatherDriver: "mixed",
    preventionStepsId: [
      "Amati kelopak bunga dan buah berlubang pada sore atau pagi hari saat ulat aktif.",
      "Pasang perangkap feromon ngengat di batas blok untuk memutus siklus bertelur.",
      "Ambil kelompok telur di balik daun secara mekanis sebelum menetas menyebar.",
    ],
    preventionStepsEn: [
      "Scout flower calyces and bored pods at dusk/dawn when larvae actively feed.",
      "Place moth pheromone traps along block perimeters to disrupt egg-laying flights.",
      "Hand-remove egg clusters under leaves mechanically before larvae disperse.",
    ],
  },
};

function daysAgoIsoDate(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function daysBetweenIsoAndToday(dateIso: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!match) return 999;
  const [, y, m, d] = match.map(Number);
  const target = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.round((today.getTime() - target.getTime()) / 86400000));
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function buildInitialRegionalPestReports(
  language: AppLanguage
): RegionalPestReport[] {
  const isEn = language === "en";

  return [
    {
      id: "seed-alert-garut-1",
      reporterLabel: "Poktan Harapan Tani",
      regionId: "garut",
      regionLabel: isEn ? "Cikajang, Garut (West Java)" : "Cikajang, Garut (Jawa Barat)",
      lat: -7.361,
      lng: 107.789,
      diseaseKey: "anthracnose",
      varietyId: "cmk",
      severity: "severe",
      affectedHectares: 3.4,
      reportedDate: daysAgoIsoDate(1),
      verifiedByAgronomist: true,
      notes: isEn
        ? "Sunken black spots spreading quickly across ripening CMK pods after four consecutive afternoon rains."
        : "Bercak cekung hitam cepat meluas pada buah CMK siap petik setelah 4 sore berturut-turut turun hujan.",
    },
    {
      id: "seed-alert-garut-2",
      reporterLabel: "Poktan Karya Mukti",
      regionId: "garut",
      regionLabel: isEn ? "Cisurupan, Garut (West Java)" : "Cisurupan, Garut (Jawa Barat)",
      lat: -7.339,
      lng: 107.771,
      diseaseKey: "anthracnose",
      varietyId: "cmk",
      severity: "severe",
      affectedHectares: 2.2,
      reportedDate: daysAgoIsoDate(2),
      verifiedByAgronomist: true,
      notes: isEn
        ? "High morning fog retention above 1,100 m elevation triggering heavy pod rot on dense rows."
        : "Kabut pagi bertahan lama di ketinggian 1.100 mdpl memicu serangan patek berat di baris rapat.",
    },
    {
      id: "seed-alert-garut-3",
      reporterLabel: "Kelompok Tani Cikandang",
      regionId: "garut",
      regionLabel: isEn ? "Cikajang Selatan, Garut" : "Cikajang Selatan, Garut",
      lat: -7.386,
      lng: 107.821,
      diseaseKey: "cercospora",
      varietyId: "cmb",
      severity: "moderate",
      affectedHectares: 1.8,
      reportedDate: daysAgoIsoDate(3),
      verifiedByAgronomist: false,
      notes: isEn
        ? "Frog-eye lesions observed on lower leaves of 48-DAT red chili blocks."
        : "Bercak mata katak mulai tampak pada daun bawah blok CMB umur 48 HST.",
    },
    {
      id: "seed-alert-garut-4",
      reporterLabel: "Koptan Mekar Jaya",
      regionId: "garut",
      regionLabel: isEn ? "Bayongbong, Garut" : "Bayongbong, Garut",
      lat: -7.289,
      lng: 107.835,
      diseaseKey: "anthracnose",
      varietyId: "crm",
      severity: "moderate",
      affectedHectares: 1.5,
      reportedDate: daysAgoIsoDate(5),
      verifiedByAgronomist: true,
      notes: isEn
        ? "Early pod-tip rot spotted on second harvest flush; sanitation picking active."
        : "Busuk ujung buah mulai ditemukan di petikan kedua; sanitasi petik aktif dilakukan.",
    },
    {
      id: "seed-alert-brebes-1",
      reporterLabel: "Poktan Sumber Rejeki",
      regionId: "brebes",
      regionLabel: isEn ? "Larangan, Brebes (Central Java)" : "Larangan, Brebes (Jawa Tengah)",
      lat: -6.971,
      lng: 108.932,
      diseaseKey: "leaf_curl_virus",
      varietyId: "crm",
      severity: "severe",
      affectedHectares: 4.1,
      reportedDate: daysAgoIsoDate(1),
      verifiedByAgronomist: true,
      notes: isEn
        ? "Heavy whitefly migration from nearby fallow plots causing shoot yellowing on 30-DAT chili."
        : "Migrasi kutu kebul tinggi dari lahan bera sekitar menyebabkan pucuk menguning pada tanaman 30 HST.",
    },
    {
      id: "seed-alert-brebes-2",
      reporterLabel: "Kelompok Tani Ketanggungan",
      regionId: "brebes",
      regionLabel: isEn ? "Ketanggungan, Brebes" : "Ketanggungan, Brebes",
      lat: -6.924,
      lng: 108.887,
      diseaseKey: "thrips_mites",
      varietyId: "cmk",
      severity: "severe",
      affectedHectares: 2.6,
      reportedDate: daysAgoIsoDate(2),
      verifiedByAgronomist: true,
      notes: isEn
        ? "Silvering & upward leaf curling surging during warm windy afternoons."
        : "Daun pucuk mengeriting ke atas dan berwarna keperakan meningkat saat angin kering sore.",
    },
    {
      id: "seed-alert-brebes-3",
      reporterLabel: "Poktan Wanasari Mandiri",
      regionId: "brebes",
      regionLabel: isEn ? "Wanasari, Brebes" : "Wanasari, Brebes",
      lat: -6.878,
      lng: 109.018,
      diseaseKey: "leaf_curl_virus",
      varietyId: "cmb",
      severity: "moderate",
      affectedHectares: 1.9,
      reportedDate: daysAgoIsoDate(4),
      verifiedByAgronomist: false,
      notes: isEn
        ? "Yellow sticky traps catching 35+ whiteflies per trap daily along north edge."
        : "Perangkap likat kuning menangkap >35 kutu kebul per hari di sisi utara lahan.",
    },
    {
      id: "seed-alert-kediri-1",
      reporterLabel: "Poktan Tani Makmur Pare",
      regionId: "kediri",
      regionLabel: isEn ? "Pare, Kediri (East Java)" : "Pare, Kediri (Jawa Timur)",
      lat: -7.764,
      lng: 112.192,
      diseaseKey: "bacterial_wilt",
      varietyId: "crm",
      severity: "moderate",
      affectedHectares: 1.4,
      reportedDate: daysAgoIsoDate(3),
      verifiedByAgronomist: true,
      notes: isEn
        ? "Scattered sudden daytime wilting in low-lying furrow sections; isolated with lime."
        : "Layu mendadak di jalur parit yang tergenang; tanaman sudah dicabut dan diberi kapur.",
    },
    {
      id: "seed-alert-kediri-2",
      reporterLabel: "Koptan Kepung Sejahtera",
      regionId: "kediri",
      regionLabel: isEn ? "Kepung, Kediri" : "Kepung, Kediri",
      lat: -7.798,
      lng: 112.264,
      diseaseKey: "anthracnose",
      varietyId: "crm",
      severity: "moderate",
      affectedHectares: 2.0,
      reportedDate: daysAgoIsoDate(4),
      verifiedByAgronomist: false,
      notes: isEn
        ? "Spotted lesions noted on red bird's eye chili after humid nights."
        : "Bercak patek muncul pada cabai rawit merah setelah malam lembap berkepanjangan.",
    },
    {
      id: "seed-alert-kediri-3",
      reporterLabel: "Poktan Puncu Lestari",
      regionId: "kediri",
      regionLabel: isEn ? "Puncu, Kediri" : "Puncu, Kediri",
      lat: -7.839,
      lng: 112.228,
      diseaseKey: "cercospora",
      varietyId: "cmk",
      severity: "low",
      affectedHectares: 0.9,
      reportedDate: daysAgoIsoDate(6),
      verifiedByAgronomist: false,
      notes: isEn
        ? "Early leaf spot spots confined to lower 20 cm canopy; pruning completed."
        : "Bercak daun awal terbatas pada 20 cm tajuk bawah; pemangkasan daun tua selesai.",
    },
    {
      id: "seed-alert-magelang-1",
      reporterLabel: "Poktan Merapi Subur",
      regionId: "magelang",
      regionLabel: isEn ? "Muntilan, Magelang (Central Java)" : "Muntilan, Magelang (Jawa Tengah)",
      lat: -7.575,
      lng: 110.289,
      diseaseKey: "leaf_curl_virus",
      varietyId: "cmk",
      severity: "moderate",
      affectedHectares: 1.7,
      reportedDate: daysAgoIsoDate(4),
      verifiedByAgronomist: true,
      notes: isEn
        ? "Cluster of geminivirus symptoms near vegetable intercrop; border sprays started."
        : "Gejala virus kuning muncul di dekat tumpangsari sayuran; pengendalian vektor dimulai.",
    },
    {
      id: "seed-alert-magelang-2",
      reporterLabel: "Poktan Sawangan",
      regionId: "magelang",
      regionLabel: isEn ? "Sawangan, Magelang" : "Sawangan, Magelang",
      lat: -7.512,
      lng: 110.341,
      diseaseKey: "thrips_mites",
      varietyId: "crm",
      severity: "low",
      affectedHectares: 0.8,
      reportedDate: daysAgoIsoDate(9),
      verifiedByAgronomist: false,
      notes: isEn
        ? "Mild thrips pressure on flowering shoots; biological predators preserved."
        : "Serangan ringan thrips pada pucuk berbunga; pengendalian hayati dijaga.",
    },
    {
      id: "seed-alert-karo-1",
      reporterLabel: "Sada Arih Berastagi",
      regionId: "karo",
      regionLabel: isEn ? "Berastagi, Karo (North Sumatra)" : "Berastagi, Karo (Sumatera Utara)",
      lat: 3.191,
      lng: 98.516,
      diseaseKey: "cercospora",
      varietyId: "cmk",
      severity: "moderate",
      affectedHectares: 1.3,
      reportedDate: daysAgoIsoDate(5),
      verifiedByAgronomist: true,
      notes: isEn
        ? "Cool highland mist favoring leaf spot; wider spacing blocks showing less infection."
        : "Kabut sejuk dataran tinggi memicu bercak daun; blok jarak tanam lebar jauh lebih aman.",
    },
    {
      id: "seed-alert-karo-2",
      reporterLabel: "Poktan Simpang Empat",
      regionId: "karo",
      regionLabel: isEn ? "Simpang Empat, Karo" : "Simpang Empat, Karo",
      lat: 3.152,
      lng: 98.472,
      diseaseKey: "armyworm",
      varietyId: "cmb",
      severity: "low",
      affectedHectares: 0.7,
      reportedDate: daysAgoIsoDate(11),
      verifiedByAgronomist: false,
      notes: isEn
        ? "Early fruit borer holes observed; pheromone traps installed."
        : "Lubang ulat buah awal ditemukan; perangkap feromon sudah dipasang.",
    },
    {
      id: "seed-alert-banyuwangi-1",
      reporterLabel: "Poktan Alasrejo",
      regionId: "banyuwangi",
      regionLabel: isEn ? "Wongsorejo, Banyuwangi (East Java)" : "Wongsorejo, Banyuwangi (Jawa Timur)",
      lat: -8.041,
      lng: 114.371,
      diseaseKey: "armyworm",
      varietyId: "crm",
      severity: "low",
      affectedHectares: 1.1,
      reportedDate: daysAgoIsoDate(12),
      verifiedByAgronomist: false,
      notes: isEn
        ? "Minor Spodoptera feeding along eastern windward block edge."
        : "Serangan ringan ulat grayak di sisi timur bedengan.",
    },
    {
      id: "seed-alert-garut-5",
      reporterLabel: "Poktan Cigedug",
      regionId: "garut",
      regionLabel: isEn ? "Cigedug, Garut (West Java)" : "Cigedug, Garut (Jawa Barat)",
      lat: -7.352,
      lng: 107.809,
      diseaseKey: "cercospora",
      varietyId: "cmk",
      severity: "low",
      affectedHectares: 0.9,
      reportedDate: daysAgoIsoDate(16),
      verifiedByAgronomist: false,
      notes: isEn
        ? "Isolated frog-eye leaf spots observed prior to late-month rains."
        : "Bercak daun awal ditemukan sebelum rangkaian hujan akhir bulan.",
    },
    {
      id: "seed-alert-brebes-4",
      reporterLabel: "Poktan Jatibarang",
      regionId: "brebes",
      regionLabel: isEn ? "Jatibarang, Brebes (Central Java)" : "Jatibarang, Brebes (Jawa Tengah)",
      lat: -6.961,
      lng: 109.064,
      diseaseKey: "thrips_mites",
      varietyId: "cmk",
      severity: "low",
      affectedHectares: 1.0,
      reportedDate: daysAgoIsoDate(19),
      verifiedByAgronomist: true,
      notes: isEn
        ? "Early dry-spell thrips scouting logged on vegetative shoots."
        : "Pemantauan awal thrips pada tunas vegetatif saat cuaca kering.",
    },
    {
      id: "seed-alert-kediri-4",
      reporterLabel: "Poktan Plosoklaten",
      regionId: "kediri",
      regionLabel: isEn ? "Plosoklaten, Kediri (East Java)" : "Plosoklaten, Kediri (Jawa Timur)",
      lat: -7.832,
      lng: 112.142,
      diseaseKey: "anthracnose",
      varietyId: "crm",
      severity: "low",
      affectedHectares: 0.7,
      reportedDate: daysAgoIsoDate(23),
      verifiedByAgronomist: false,
      notes: isEn
        ? "Few early spotted pods removed cleanly during harvest round."
        : "Beberapa buah berbercak awal segera dipetik bersih saat panen.",
    },
    {
      id: "seed-alert-magelang-3",
      reporterLabel: "Poktan Ngablak",
      regionId: "magelang",
      regionLabel: isEn ? "Ngablak, Magelang (Central Java)" : "Ngablak, Magelang (Jawa Tengah)",
      lat: -7.406,
      lng: 110.386,
      diseaseKey: "leaf_curl_virus",
      varietyId: "cmk",
      severity: "low",
      affectedHectares: 0.6,
      reportedDate: daysAgoIsoDate(26),
      verifiedByAgronomist: false,
      notes: isEn
        ? "Baseline whitefly monitoring on newly transplanted chili seedlings."
        : "Pemantauan awal kutu kebul pada tanaman cabai muda pasca-pindah tanam.",
    },
  ];
}

export function computeRegionalOutbreakClusters(
  reports: RegionalPestReport[]
): RegionalOutbreakCluster[] {
  const byRegion = new Map<string, RegionalPestReport[]>();
  for (const r of reports) {
    const key = r.regionId || r.regionLabel;
    const list = byRegion.get(key) || [];
    list.push(r);
    byRegion.set(key, list);
  }

  const clusters: RegionalOutbreakCluster[] = [];
  for (const [regionId, group] of byRegion.entries()) {
    if (group.length === 0) continue;
    const avgLat = group.reduce((s, r) => s + r.lat, 0) / group.length;
    const avgLng = group.reduce((s, r) => s + r.lng, 0) / group.length;
    const severeCount = group.filter((r) => r.severity === "severe").length;
    const moderateCount = group.filter((r) => r.severity === "moderate").length;
    const totalAffectedHa =
      Math.round(group.reduce((s, r) => s + r.affectedHectares, 0) * 10) / 10;

    const diseaseCount: Partial<Record<PestDiseaseCategory, number>> = {};
    for (const r of group) {
      diseaseCount[r.diseaseKey] = (diseaseCount[r.diseaseKey] || 0) + 1;
    }
    const dominantDisease = (
      Object.entries(diseaseCount).sort((a, b) => (b[1] || 0) - (a[1] || 0))[0]?.[0] ||
      group[0].diseaseKey
    ) as PestDiseaseCategory;

    let tier: OutbreakAlertTier = "low";
    if (severeCount >= 2 || (group.length >= 3 && totalAffectedHa >= 6)) {
      tier = "critical";
    } else if (severeCount >= 1 || moderateCount >= 2 || group.length >= 2) {
      tier = "elevated";
    }

    const hub = CHILI_SENTRA_REGIONS.find((h) => h.id === regionId);
    const radiusMeters =
      tier === "critical" ? 26000 : tier === "elevated" ? 18000 : 11000;

    clusters.push({
      regionId,
      regionLabel: hub ? hub.shortName : group[0].regionLabel,
      lat: avgLat,
      lng: avgLng,
      radiusMeters,
      tier,
      reportCount: group.length,
      severeCount,
      totalAffectedHa,
      dominantDisease,
    });
  }

  return clusters;
}

export interface EarlyWarningAssessment {
  tier: OutbreakAlertTier;
  scopeLabel: string;
  nearbyReportsCount: number;
  severeReportsCount: number;
  totalAffectedHa: number;
  dominantDisease: PestDiseaseCategory | null;
  weatherAmplified: boolean;
  headline: string;
  summary: string;
  immediateActions: string[];
}

export function computeEarlyWarningAssessment(params: {
  reports: RegionalPestReport[];
  focusRegionId: string;
  userCoords: { lat: number; lng: number } | null;
  weatherReport: LocalWeatherReport | null;
  language: AppLanguage;
}): EarlyWarningAssessment {
  const { reports, focusRegionId, userCoords, weatherReport, language } = params;
  const isEn = language === "en";

  const recentReports = reports.filter((r) => daysBetweenIsoAndToday(r.reportedDate) <= 14);
  const pool = recentReports.length > 0 ? recentReports : reports;

  let scoped: RegionalPestReport[] = [];
  let scopeLabel = isEn ? "All Chili Production Regions" : "Seluruh Sentra Cabai";

  if (focusRegionId === "gps" && userCoords) {
    scoped = pool.filter(
      (r) => haversineDistanceKm(userCoords.lat, userCoords.lng, r.lat, r.lng) <= 65
    );
    scopeLabel = isEn ? "Within 65 km of Your GPS" : "Radius 65 km dari GPS Anda";
  } else if (focusRegionId !== "all") {
    const hub = CHILI_SENTRA_REGIONS.find((h) => h.id === focusRegionId);
    if (hub) {
      scoped = pool.filter(
        (r) =>
          r.regionId === hub.id ||
          haversineDistanceKm(hub.lat, hub.lng, r.lat, r.lng) <= 50
      );
      scopeLabel = isEn ? hub.labelEn : hub.labelId;
    } else {
      scoped = pool;
    }
  } else {
    scoped = pool;
  }

  const severeCount = scoped.filter((r) => r.severity === "severe").length;
  const moderateCount = scoped.filter((r) => r.severity === "moderate").length;
  const totalAffectedHa =
    Math.round(scoped.reduce((sum, r) => sum + r.affectedHectares, 0) * 10) / 10;

  const diseaseTally: Partial<Record<PestDiseaseCategory, number>> = {};
  for (const r of scoped) {
    diseaseTally[r.diseaseKey] = (diseaseTally[r.diseaseKey] || 0) + (r.severity === "severe" ? 2 : 1);
  }
  const dominantDisease = (
    Object.entries(diseaseTally).sort((a, b) => (b[1] || 0) - (a[1] || 0))[0]?.[0] ||
    null
  ) as PestDiseaseCategory | null;

  const meta = dominantDisease ? PEST_DISEASE_META[dominantDisease] : null;
  const weatherAmplified = Boolean(
    weatherReport &&
      meta &&
      ((weatherReport.riskType === "heavy_rain" && meta.weatherDriver === "rain_humidity") ||
        (weatherReport.riskType === "extreme_heat" && meta.weatherDriver === "heat_dry") ||
        weatherReport.riskType === "both")
  );

  let tier: OutbreakAlertTier = "low";
  if (
    severeCount >= 2 ||
    (scoped.length >= 3 && totalAffectedHa >= 6) ||
    (severeCount >= 1 && weatherAmplified)
  ) {
    tier = "critical";
  } else if (severeCount >= 1 || moderateCount >= 2 || scoped.length >= 3 || weatherAmplified) {
    tier = "elevated";
  }

  const diseaseLabel = meta
    ? isEn
      ? meta.labelEn
      : meta.labelId
    : isEn
    ? "No active outbreak cluster"
    : "Belum ada klaster wabah aktif";

  if (scoped.length === 0) {
    return {
      tier: weatherAmplified ? "elevated" : "low",
      scopeLabel,
      nearbyReportsCount: 0,
      severeReportsCount: 0,
      totalAffectedHa: 0,
      dominantDisease: null,
      weatherAmplified,
      headline: isEn
        ? `Low Outbreak Pressure · ${scopeLabel}`
        : `Risiko Wabah Rendah · ${scopeLabel}`,
      summary: isEn
        ? "No farmer disease reports logged within the selected radius over the past 14 days. Maintain routine 3-day scouting."
        : "Belum ada laporan wabah dari kelompok tani di radius terpilih dalam 14 hari terakhir. Lanjutkan pengamatan rutin tiap 3 hari.",
      immediateActions: isEn
        ? [
            "Keep field sanitation active after harvest rounds.",
            "Report early symptoms so neighboring chili farmers get timely notice.",
          ]
        : [
            "Jaga kebersihan gulma dan sisa buah setelah setiap putaran panen.",
            "Laporkan gejala awal bila muncul agar petani sekitar lebih cepat waspada.",
          ],
    };
  }

  const headline =
    tier === "critical"
      ? isEn
        ? `Early Warning: Critical ${diseaseLabel} Outbreak Pressure (${scopeLabel})`
        : `Peringatan Dini: Tekanan Wabah Tinggi ${diseaseLabel} (${scopeLabel})`
      : tier === "elevated"
      ? isEn
        ? `Elevated Regional Watch: ${diseaseLabel} Rising (${scopeLabel})`
        : `Status Waspada Wilayah: ${diseaseLabel} Meningkat (${scopeLabel})`
      : isEn
      ? `Low / Localized Monitoring · ${diseaseLabel} (${scopeLabel})`
      : `Pantauan Ringan · ${diseaseLabel} (${scopeLabel})`;

  const weatherNote = weatherAmplified
    ? isEn
      ? " Local forecast matches conditions that accelerate rapid regional spread."
      : " Prakiraan cuaca lokal mendukung percepatan penularan di lapangan."
    : "";

  const summary = isEn
    ? `${scoped.length} nearby farmer reports over the last 14 days (${severeCount} severe, ${totalAffectedHa} ha affected). Dominant threat: ${diseaseLabel}.${weatherNote}`
    : `${scoped.length} laporan petani sekitar dalam 14 hari terakhir (${severeCount} berat, total ${totalAffectedHa} ha terdampak). Ancaman utama: ${diseaseLabel}.${weatherNote}`;

  const immediateActions = meta
    ? isEn
      ? meta.preventionStepsEn
      : meta.preventionStepsId
    : [];

  return {
    tier,
    scopeLabel,
    nearbyReportsCount: scoped.length,
    severeReportsCount: severeCount,
    totalAffectedHa,
    dominantDisease,
    weatherAmplified,
    headline,
    summary,
    immediateActions,
  };
}

export function getVarietyShortLabel(varietyId: ChiliVarietyId): string {
  if (varietyId === "cmk") return "CMK";
  if (varietyId === "crm") return "CRM";
  return "CMB";
}
