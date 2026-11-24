import type {
  AppLanguage,
  ChiliVarietyId,
  ChiliVarietyProfile,
  DiagnosisKey,
  HeldOutSampleCase,
  PlantDiagnosisResult,
} from "../types";

export const SYMPTOM_CHIPS = [
  { id: "sunken_dark_spots", label: "Bercak cekung hitam/cokelat di buah", hints: ["anthracnose"] },
  { id: "yellow_curled_leaves", label: "Daun muda menguning & keriting ke atas", hints: ["leaf_curl_virus"] },
  { id: "frogeye_leaf_spots", label: "Bercak bulat dengan tengah abu-abu di daun", hints: ["cercospora"] },
  { id: "sudden_wilting", label: "Tanaman mendadak layu meski tanah lembap", hints: ["bacterial_wilt"] },
  { id: "healthy_glossy", label: "Buah & daun tampak bersih tanpa bercak", hints: ["healthy"] },
] as const;

export const LOCAL_PATHOLOGY_LIBRARY: Record<DiagnosisKey, PlantDiagnosisResult> = {
  anthracnose: {
    diagnosisKey: "anthracnose",
    diagnosisName: "Antraknosa / Patek (Colletotrichum spp.)",
    category: "Jamur",
    confidencePercent: 86,
    differentialDiagnoses: [
      "Berbeda dari Bercak Cercospora: antraknosa menyerang buah dengan bercak cekung basah dan lingkaran konsentris gelap.",
      "Berbeda dari Busuk Buah Phytophthora: tepi bercak patek lebih tegas dan sering memunculkan massa spora oranye saat lembap.",
    ],
    severityLevel: "Sedang",
    severityGuidance:
      "Serangan berada pada fase aktif menular, terutama cepat menyebar saat hujan atau embun pagi tinggi. Buah terinfeksi dapat menurunkan mutu panen secara drastis.",
    sprayingGuidance:
      "Lakukan penyemprotan terarah saja pada blok terdampak dengan rotasi bahan aktif fungisida (misal azoksistrobin atau mankozeb/propineb). Jangan menyemprot seluruh kebun secara berlebihan bila baru beberapa pohon.",
    nextSteps: [
      "Petik dan musnahkan (kubur/bakar jauh dari bedengan) semua buah yang sudah berlubang atau busuk agar spora tidak menempel ke buah sehat.",
      "Kurangi kelembapan tajuk: bersihkan gulma di bawah mulsa dan pastikan saluran drainase antar bedengan lancar.",
      "Semprot fungisida kontak/sistemik secara bergantian pagi hari setelah embun kering, hindari penyemprotan menjelang hujan.",
      "Pantau kembali buah muda 3–4 hari ke depan untuk memastikan bercak baru berhenti muncul.",
    ],
    summarySimpleBahasa:
      "Ciri utama mengarah ke penyakit patek (antraknosa) yang disebabkan jamur saat cuaca lembap. Segera petik dan buang buah busuk dari kebun sebelum menyebar, lalu semprot terarah dengan fungisida berotasi.",
  },
  cercospora: {
    diagnosisKey: "cercospora",
    diagnosisName: "Bercak Daun Cercospora (Mata Katak)",
    category: "Jamur",
    confidencePercent: 84,
    differentialDiagnoses: [
      "Berbeda dari Antraknosa: bercak Cercospora dominan di daun dengan pusat kelabu pucat dan tepi cokelat kemerahan ('mata katak').",
      "Berbeda dari Virus Kuning: daun tidak mengeriting kaku, melainkan berlubang/rontok dari daun tua bawah.",
    ],
    severityLevel: "Ringan",
    severityGuidance:
      "Infeksi daun tingkat awal hingga sedang; bila dibiarkan akan membuat daun tua rontok lebih cepat sehingga pembesaran buah berkurang.",
    sprayingGuidance:
      "Jika bercak baru ditemukan di daun bawah saja, cukup lakukan perompesan daun sakit terlebih dahulu. Penyemprotan fungisida kontak berbahan tembaga atau klorotalonil dilakukan hanya jika >15% daun mulai berbintik.",
    nextSteps: [
      "Pangkas daun bagian bawah yang dipenuhi bercak mata katak dan keluarkan dari lahan.",
      "Hindari penyiraman dari atas tajuk (sprinkler) pada sore hari agar daun tidak basah semalaman.",
      "Berikan pupuk susulan berimbang (kalium & kalsium) untuk memperkuat dinding sel daun.",
      "Jika penyebaran berlanjut, semprot fungisida kontak secara merata pada bagian bawah daun.",
    ],
    summarySimpleBahasa:
      "Ini gejala bercak daun mata katak (Cercospora) yang umum muncul saat pergantian cuaca lembap. Buang daun bawah yang berbintik terlebih dahulu dan jaga sirkulasi udara sebelum memutuskan penyemprotan.",
  },
  leaf_curl_virus: {
    diagnosisKey: "leaf_curl_virus",
    diagnosisName: "Virus Kuning / Keriting Daun (Begomovirus & Vektor Thrips)",
    category: "Virus & Vektor",
    confidencePercent: 88,
    differentialDiagnoses: [
      "Berbeda dari Antraknosa maupun Cercospora: tidak ada bercak nekrotik cekung; pucuk menguning mosaik dan menggulung.",
      "Penting dipastikan: keriting akibat thrips/tungau biasanya melengkung ke atas dengan warna keperakan di balik daun, sering bersamaan dengan infeksi virus dari kutu kebul.",
    ],
    severityLevel: "Berat",
    severityGuidance:
      "Tanaman yang sudah terinfeksi virus sistemik tidak bisa disembuhkan dengan fungisida. Fokus utama adalah mencegah kutu kebul dan thrips memindahkan virus ke tanaman sehat di sebelahnya.",
    sprayingGuidance:
      "JANGAN gunakan fungisida untuk gejala ini karena penyebabnya bukan jamur. Kendalikan serangga vektor (kutu kebul/thrips) secara terukur memakai perangkap likat kuning dan insektisida selektif berotasi (abamektin/imidakloprid sesuai dosis anjuran).",
    nextSteps: [
      "Cabut dan masukkan ke karung tanaman muda yang sudah kerdil parah (<35 HST) agar tidak menjadi sumber penularan di bedengan.",
      "Pasang perangkap likat kuning (yellow sticky trap) sekitar 20–30 buah per hektar untuk menangkap kutu kebul.",
      "Periksa balik daun pucuk: bila ada thrips/tungau, lakukan penyemprotan terarah pada bagian pucuk dan balik daun di sore hari.",
      "Berikan nutrisi daun (asam amino/mikro) pada tanaman sehat di sekitar untuk menjaga ketahanan tumbuh.",
    ],
    summarySimpleBahasa:
      "Gejala daun kuning dan keriting ini mengarah pada serangan virus kuning bersama hama pengisap (kutu kebul atau thrips). Jangan disemprot fungisida; fokus pada pemasangan perangkap kuning dan kendalikan hama penularnya.",
  },
  bacterial_wilt: {
    diagnosisKey: "bacterial_wilt",
    diagnosisName: "Layu Bakteri / Layu Fusarium",
    category: "Bakteri",
    confidencePercent: 78,
    differentialDiagnoses: [
      "Berbeda dari kekeringan biasa: tanaman tetap layu di pagi hari meski tanah bedengan cukup basah.",
      "Uji sederhana di kebun: potong pangkal batang lalu celup ke air jernih—bila keluar benang putih keruh (ooze) dalam 2 menit, itu Layu Bakteri (Ralstonia).",
    ],
    severityLevel: "Berat",
    severityGuidance:
      "Infeksi menyerang pembuluh angkut air di batang sehingga berisiko menular lewat aliran air siraman ke pohon sebelah.",
    sprayingGuidance:
      "Penyemprotan daun tidak efektif untuk layu pembuluh. Hindari menyiram atau menggenangi jalur tanaman sakit ke arah tanaman sehat.",
    nextSteps: [
      "Lakukan uji celup batang dalam gelas air jernih selama 2 menit untuk memastikan bakteri vs jamur Fusarium.",
      "Cabut tanaman yang layu total beserta tanah di perakarannya, lalu taburi lubang tanam dengan kapur dolomit atau agens hayati Trichoderma.",
      "Hentikan pemupukan nitrogen dosis tinggi (urea) sementara waktu karena mempercepat pembusukan jaringan.",
      "Perbaiki saluran pembuangan air agar akar tidak tergenang saat hujan.",
    ],
    summarySimpleBahasa:
      "Layu mendadak saat tanah masih lembap menandakan sumbatan di pembuluh batang akibat bakteri atau jamur tanah. Jangan disemprot daun; lakukan uji celup batang di air jernih dan isolasi lubang tanam.",
  },
  healthy: {
    diagnosisKey: "healthy",
    diagnosisName: "Tanaman Cabai Sehat",
    category: "Sehat",
    confidencePercent: 90,
    differentialDiagnoses: [
      "Tidak ditemukan lesi cekung Antraknosa, bercak mata katak Cercospora, maupun mosaik virus pada daun dan buah.",
    ],
    severityLevel: "Sehat",
    severityGuidance:
      "Kondisi kanopi dan buah terlihat prima. Pertahankan pemantauan rutin setiap 3–4 hari, terutama setelah hujan deras.",
    sprayingGuidance:
      "Tidak perlu penyemprotan pestisida kimia kuratif saat ini. Hemat biaya produksi dengan menjaga sanitasi kebun dan pemupukan berimbang.",
    nextSteps: [
      "Lanjutkan pengamatan berkala di balik daun pucuk untuk mendeteksi thrips atau kutu kebul sejak dini.",
      "Jaga kebersihan gulma di selokan bedengan agar kelembapan di sekitar buah tetap rendah.",
      "Pastikan pemupukan kalium dan kalsium tercukupi saat fase pembungaan hingga pembesaran buah.",
    ],
    summarySimpleBahasa:
      "Tanaman cabai tampak sehat dengan daun hijau segar dan kulit buah mulus. Belum perlu penyemprotan obat tambahan—cukup lanjutkan perawatan dan pantau rutin setelah hujan.",
  },
  uncertain: {
    diagnosisKey: "uncertain",
    diagnosisName: "Perlu Foto Ulang Lebih Dekat",
    category: "Perlu Foto Ulang",
    confidencePercent: 52,
    differentialDiagnoses: [
      "Cahaya terlalu redup atau fokus kurang tajam untuk membedakan bercak Antraknosa dan Cercospora.",
    ],
    severityLevel: "Ringan",
    severityGuidance:
      "Belum dapat memastikan tingkat keparahan hanya dari tangkapan saat ini. Pilih gejala tambahan di panel kiri atau ambil ulang foto dekat.",
    sprayingGuidance:
      "Tunda penyemprotan sampai gejala teridentifikasi jelas agar biaya obat tidak terbuang sia-sia.",
    nextSteps: [
      "Ambil foto jarak 15–20 cm menghadap satu daun atau satu buah yang paling jelas gejalanya.",
      "Hindari bayangan tangan menutupi bercak; manfaatkan cahaya pagi atau siang hari.",
      "Pilih tanda gejala tambahan yang paling sesuai pada daftar di sebelah kiri.",
    ],
    summarySimpleBahasa:
      "Foto belum cukup jelas untuk membedakan jenis penyakit secara pasti. Ambil foto lebih dekat pada satu buah atau daun yang bermasalah, atau pilih ciri gejala di samping.",
  },
};

export const HELD_OUT_TEST_SET: HeldOutSampleCase[] = [
  {
    id: "sample-anthracnose",
    title: "Buah Cabai Merah — Bercak Cekung (Patek)",
    organType: "Buah",
    varietyId: "cmk",
    imagePath: "/src/assets/images/chili_anthracnose_fruit_1795304480942.jpg",
    groundTruthKey: "anthracnose",
    groundTruthLabel: "Antraknosa / Patek (Colletotrichum spp.)",
    observedSymptoms: ["sunken_dark_spots"],
    visualHint: "Lesi bulat cekung berwarna cokelat kehitaman pada buah merah matang.",
  },
  {
    id: "sample-virus",
    title: "Pucuk Daun — Kuning Mosaik & Keriting",
    organType: "Daun",
    varietyId: "crm",
    imagePath: "/src/assets/images/chili_leaf_curl_virus_1795304481432.jpg",
    groundTruthKey: "leaf_curl_virus",
    groundTruthLabel: "Virus Kuning / Keriting Daun (Begomovirus & Vektor Thrips)",
    observedSymptoms: ["yellow_curled_leaves"],
    visualHint: "Daun muda menguning belang mosaik dan tepinya menggulung ke atas.",
  },
  {
    id: "sample-cercospora",
    title: "Daun Tengah — Bercak Mata Katak",
    organType: "Daun",
    varietyId: "cmb",
    imagePath: "/src/assets/images/chili_cercospora_leaf_1795304481768.jpg",
    groundTruthKey: "cercospora",
    groundTruthLabel: "Bercak Daun Cercospora (Mata Katak)",
    observedSymptoms: ["frogeye_leaf_spots"],
    visualHint: "Bercak bulat bertepi cokelat dengan bagian tengah abu-abu pucat dan halo kuning.",
  },
  {
    id: "sample-healthy",
    title: "Rumpun Cabai — Kondisi Sehat",
    organType: "Tanaman",
    varietyId: "cmk",
    imagePath: "/src/assets/images/chili_healthy_crop_1795304481934.jpg",
    groundTruthKey: "healthy",
    groundTruthLabel: "Tanaman Cabai Sehat",
    observedSymptoms: ["healthy_glossy"],
    visualHint: "Buah merah dan hijau mengilap bersih tanpa bercak, daun hijau rata.",
  },
];

// 12-month historical (Des 2025 - Nov 2026) + 6-month forecast (Des 2026 - Mei 2027)
// Grounded in realistic Indonesian wholesale/farm-gate chili dynamics (Rp/kg).
export const CHILI_VARIETIES: Record<ChiliVarietyId, ChiliVarietyProfile> = {
  cmk: {
    id: "cmk",
    name: "Cabai Merah Keriting (CMK)",
    shortCode: "CMK",
    cycleDaysLabel: "75–85 hari setelah tanam",
    harvestWeeksOffset: 11,
    keySentras: "Garut, Brebes, Magelang, Karo",
    currentSpotPriceRp: 38500,
    twelveMonthAvgRp: 36200,
    volatilityNote:
      "Harga cenderung menguat saat curah hujan tinggi (Jan–Feb) karena risiko patek menurunkan pasokan, lalu melandai pada puncak panen kemarau.",
    series: [
      { monthKey: "2025-12", monthLabel: "Desember 2025", shortLabel: "Des 25", kind: "historical", actualAvgRp: 41000, forecastLowRp: 38000, forecastMidRp: 41000, forecastHighRp: 44500, supplyPressure: "Rendah", driverNote: "Permintaan Natal & Tahun Baru, hujan mulai intens." },
      { monthKey: "2026-01", monthLabel: "Januari 2026", shortLabel: "Jan 26", kind: "historical", actualAvgRp: 46500, forecastLowRp: 43000, forecastMidRp: 46500, forecastHighRp: 51000, supplyPressure: "Rendah", driverNote: "Puncak hujan di Jawa menurunkan petikan akibat patek." },
      { monthKey: "2026-02", monthLabel: "Februari 2026", shortLabel: "Feb 26", kind: "historical", actualAvgRp: 44000, forecastLowRp: 40500, forecastMidRp: 44000, forecastHighRp: 48500, supplyPressure: "Rendah", driverNote: "Menjelang awal Ramadan, stok sentra Jawa Barat terbatas." },
      { monthKey: "2026-03", monthLabel: "Maret 2026", shortLabel: "Mar 26", kind: "historical", actualAvgRp: 52000, forecastLowRp: 47000, forecastMidRp: 52000, forecastHighRp: 57500, supplyPressure: "Rendah", driverNote: "Lonjakan permintaan Ramadan–Idul Fitri." },
      { monthKey: "2026-04", monthLabel: "April 2026", shortLabel: "Apr 26", kind: "historical", actualAvgRp: 35000, forecastLowRp: 31000, forecastMidRp: 35000, forecastHighRp: 39000, supplyPressure: "Sedang", driverNote: "Normalisasi pasca Lebaran & mulai masuk panen dataran sedang." },
      { monthKey: "2026-05", monthLabel: "Mei 2026", shortLabel: "Mei 26", kind: "historical", actualAvgRp: 29500, forecastLowRp: 26000, forecastMidRp: 29500, forecastHighRp: 33500, supplyPressure: "Sedang", driverNote: "Pasokan Sumatera & Jawa mulai bersamaan." },
      { monthKey: "2026-06", monthLabel: "Juni 2026", shortLabel: "Jun 26", kind: "historical", actualAvgRp: 24000, forecastLowRp: 20500, forecastMidRp: 24000, forecastHighRp: 27500, supplyPressure: "Tinggi", driverNote: "Panen raya awal kemarau menekan harga di tingkat petani." },
      { monthKey: "2026-07", monthLabel: "Juli 2026", shortLabel: "Jul 26", kind: "historical", actualAvgRp: 22500, forecastLowRp: 19000, forecastMidRp: 22500, forecastHighRp: 26000, supplyPressure: "Tinggi", driverNote: "Puncak pasokan sentra Brebes & Magelang." },
      { monthKey: "2026-08", monthLabel: "Agustus 2026", shortLabel: "Agu 26", kind: "historical", actualAvgRp: 27000, forecastLowRp: 23500, forecastMidRp: 27000, forecastHighRp: 31000, supplyPressure: "Sedang", driverNote: "Pasokan mulai berkurang di lahan tadah hujan." },
      { monthKey: "2026-09", monthLabel: "September 2026", shortLabel: "Sep 26", kind: "historical", actualAvgRp: 33000, forecastLowRp: 29000, forecastMidRp: 33000, forecastHighRp: 37500, supplyPressure: "Sedang", driverNote: "Fase jeda tanam sebelum musim tanam penghujan." },
      { monthKey: "2026-10", monthLabel: "Oktober 2026", shortLabel: "Okt 26", kind: "historical", actualAvgRp: 36500, forecastLowRp: 32500, forecastMidRp: 36500, forecastHighRp: 41000, supplyPressure: "Sedang", driverNote: "Keseimbangan pasokan-permintaan relatif stabil." },
      { monthKey: "2026-11", monthLabel: "November 2026", shortLabel: "Nov 26", kind: "historical", actualAvgRp: 38500, forecastLowRp: 34500, forecastMidRp: 38500, forecastHighRp: 43000, supplyPressure: "Sedang", driverNote: "Peralihan musim mulai menahan laju panen di sentra utama." },
      // Forecast 6 months
      { monthKey: "2026-12", monthLabel: "Desember 2026", shortLabel: "Des 26", kind: "forecast", forecastLowRp: 36000, forecastMidRp: 42500, forecastHighRp: 49000, supplyPressure: "Rendah", driverNote: "Permintaan akhir tahun meningkat sementara intensitas hujan naik." },
      { monthKey: "2027-01", monthLabel: "Januari 2027", shortLabel: "Jan 27", kind: "forecast", forecastLowRp: 39000, forecastMidRp: 46000, forecastHighRp: 54000, supplyPressure: "Rendah", driverNote: "Risiko kehilangan hasil akibat patek cenderung menahan pasokan." },
      { monthKey: "2027-02", monthLabel: "Februari 2027", shortLabel: "Feb 27", kind: "forecast", forecastLowRp: 42000, forecastMidRp: 49500, forecastHighRp: 58000, supplyPressure: "Rendah", driverNote: "Menjelang Ramadan 2027, permintaan pasar induk biasanya menguat." },
      { monthKey: "2027-03", monthLabel: "Maret 2027", shortLabel: "Mar 27", kind: "forecast", forecastLowRp: 35000, forecastMidRp: 43000, forecastHighRp: 52000, supplyPressure: "Sedang", driverNote: "Potensi penumpukan panen dari petani yang mengejar momen Lebaran." },
      { monthKey: "2027-04", monthLabel: "April 2027", shortLabel: "Apr 27", kind: "forecast", forecastLowRp: 24500, forecastMidRp: 31000, forecastHighRp: 38000, supplyPressure: "Tinggi", driverNote: "Waspada kelebihan pasokan bila tanam Desember–Januari dilakukan serentak." },
      { monthKey: "2027-05", monthLabel: "Mei 2027", shortLabel: "Mei 27", kind: "forecast", forecastLowRp: 21000, forecastMidRp: 27000, forecastHighRp: 33500, supplyPressure: "Tinggi", driverNote: "Masuk gelombang panen kemarau; risiko harga jatuh di bawah BEP regional." },
      { monthKey: "2027-06", monthLabel: "Juni 2027", shortLabel: "Jun 27", kind: "forecast", forecastLowRp: 19500, forecastMidRp: 25000, forecastHighRp: 31000, supplyPressure: "Tinggi", driverNote: "Puncak panen awal kemarau di Jawa & Sumatera menekan harga petani." },
      { monthKey: "2027-07", monthLabel: "Juli 2027", shortLabel: "Jul 27", kind: "forecast", forecastLowRp: 20000, forecastMidRp: 25500, forecastHighRp: 32000, supplyPressure: "Tinggi", driverNote: "Pasokan sentra dataran tinggi tetap melimpah sepanjang Juli." },
      { monthKey: "2027-08", monthLabel: "Agustus 2027", shortLabel: "Agu 27", kind: "forecast", forecastLowRp: 24000, forecastMidRp: 29500, forecastHighRp: 36000, supplyPressure: "Sedang", driverNote: "Lahan tadah hujan mulai selesai panen sehingga suplai berangsur turun." },
      { monthKey: "2027-09", monthLabel: "September 2027", shortLabel: "Sep 27", kind: "forecast", forecastLowRp: 28500, forecastMidRp: 34500, forecastHighRp: 41500, supplyPressure: "Sedang", driverNote: "Masa transisi tanam menjelang musim hujan membantu harga pulih." },
      { monthKey: "2027-10", monthLabel: "Oktober 2027", shortLabel: "Okt 27", kind: "forecast", forecastLowRp: 31500, forecastMidRp: 38000, forecastHighRp: 45500, supplyPressure: "Sedang", driverNote: "Permintaan pasar induk stabil seiring berkurangnya panen kemarau." },
      { monthKey: "2027-11", monthLabel: "November 2027", shortLabel: "Nov 27", kind: "forecast", forecastLowRp: 34500, forecastMidRp: 41000, forecastHighRp: 49000, supplyPressure: "Rendah", driverNote: "Awal musim hujan kembali meningkatkan risiko patek dan menahan pasokan." },
    ],
    annualBands: [
      { year: "2023", label: "2023", kind: "historical", lowRp: 23500, avgOrMidRp: 38200, highRp: 58000, dominantPressure: "Sedang", driverNote: "Kemarau El Niño akhir tahun mendorong lonjakan harga kuartal IV." },
      { year: "2024", label: "2024", kind: "historical", lowRp: 21000, avgOrMidRp: 35400, highRp: 53500, dominantPressure: "Sedang", driverNote: "Panen raya pertengahan tahun sempat menekan harga sebelum pulih di akhir tahun." },
      { year: "2025", label: "2025", kind: "historical", lowRp: 20500, avgOrMidRp: 34800, highRp: 49500, dominantPressure: "Sedang", driverNote: "Pasokan kemarau cukup merata; penguatan terjadi saat hujan awal tahun." },
      { year: "2026", label: "2026 (Aktual)", kind: "historical", lowRp: 22500, avgOrMidRp: 36200, highRp: 52000, dominantPressure: "Sedang", driverNote: "Puncak Ramadan Maret (Rp52rb) diikuti tekanan panen raya Juni–Juli (Rp22,5rb)." },
      { year: "2027", label: "2027 (Prakiraan)", kind: "forecast", lowRp: 19500, avgOrMidRp: 36000, highRp: 58000, dominantPressure: "Sedang", driverNote: "Rentang tahunan lebar antara puncak pra-Ramadan (Feb) dan panen raya (Jun–Jul)." },
    ],
  },
  crm: {
    id: "crm",
    name: "Cabai Rawit Merah (CRM)",
    shortCode: "CRM",
    cycleDaysLabel: "80–95 hari setelah tanam",
    harvestWeeksOffset: 12,
    keySentras: "Kediri, Blitar, Malang, Banyuwangi, Lombok",
    currentSpotPriceRp: 46000,
    twelveMonthAvgRp: 48900,
    volatilityNote:
      "Rawit merah paling tajam berfluktuasi: bisa menembus Rp75.000/kg saat pasokan terhambat, namun cepat turun ke Rp20.000-an saat panen serentak Jawa Timur.",
    series: [
      { monthKey: "2025-12", monthLabel: "Desember 2025", shortLabel: "Des 25", kind: "historical", actualAvgRp: 54000, forecastLowRp: 49000, forecastMidRp: 54000, forecastHighRp: 60000, supplyPressure: "Rendah", driverNote: "Akhir tahun dan curah hujan menekan petikan rawit." },
      { monthKey: "2026-01", monthLabel: "Januari 2026", shortLabel: "Jan 26", kind: "historical", actualAvgRp: 64000, forecastLowRp: 58000, forecastMidRp: 64000, forecastHighRp: 71000, supplyPressure: "Rendah", driverNote: "Bunga rontok di sentra Kediri & Malang karena hujan lebat." },
      { monthKey: "2026-02", monthLabel: "Februari 2026", shortLabel: "Feb 26", kind: "historical", actualAvgRp: 61000, forecastLowRp: 55000, forecastMidRp: 61000, forecastHighRp: 68000, supplyPressure: "Rendah", driverNote: "Pasokan tetap ketat menjelang Ramadan." },
      { monthKey: "2026-03", monthLabel: "Maret 2026", shortLabel: "Mar 26", kind: "historical", actualAvgRp: 72000, forecastLowRp: 65000, forecastMidRp: 72000, forecastHighRp: 80000, supplyPressure: "Rendah", driverNote: "Puncak permintaan rumah tangga & kuliner saat Lebaran." },
      { monthKey: "2026-04", monthLabel: "April 2026", shortLabel: "Apr 26", kind: "historical", actualAvgRp: 44000, forecastLowRp: 38000, forecastMidRp: 44000, forecastHighRp: 50000, supplyPressure: "Sedang", driverNote: "Koreksi tajam pasca Lebaran karena kiriman antar pulau normal." },
      { monthKey: "2026-05", monthLabel: "Mei 2026", shortLabel: "Mei 26", kind: "historical", actualAvgRp: 34000, forecastLowRp: 29000, forecastMidRp: 34000, forecastHighRp: 39000, supplyPressure: "Tinggi", driverNote: "Panen awal di Jawa Timur mulai melimpah." },
      { monthKey: "2026-06", monthLabel: "Juni 2026", shortLabel: "Jun 26", kind: "historical", actualAvgRp: 27000, forecastLowRp: 23000, forecastMidRp: 27000, forecastHighRp: 31500, supplyPressure: "Tinggi", driverNote: "Kelebihan pasokan musiman dari sentra Blitar & Banyuwangi." },
      { monthKey: "2026-07", monthLabel: "Juli 2026", shortLabel: "Jul 26", kind: "historical", actualAvgRp: 26000, forecastLowRp: 22000, forecastMidRp: 26000, forecastHighRp: 30500, supplyPressure: "Tinggi", driverNote: "Pasokan masih melimpah; banyak petani menunda petik merah." },
      { monthKey: "2026-08", monthLabel: "Agustus 2026", shortLabel: "Agu 26", kind: "historical", actualAvgRp: 32500, forecastLowRp: 28000, forecastMidRp: 32500, forecastHighRp: 37500, supplyPressure: "Sedang", driverNote: "Serangan hama thrips kemarau mulai memperlambat produksi." },
      { monthKey: "2026-09", monthLabel: "September 2026", shortLabel: "Sep 26", kind: "historical", actualAvgRp: 39000, forecastLowRp: 34000, forecastMidRp: 39000, forecastHighRp: 44500, supplyPressure: "Sedang", driverNote: "Volume pasar induk berangsur mengecil." },
      { monthKey: "2026-10", monthLabel: "Oktober 2026", shortLabel: "Okt 26", kind: "historical", actualAvgRp: 43000, forecastLowRp: 38000, forecastMidRp: 43000, forecastHighRp: 49000, supplyPressure: "Sedang", driverNote: "Keseimbangan harga kembali sehat di tingkat petani." },
      { monthKey: "2026-11", monthLabel: "November 2026", shortLabel: "Nov 26", kind: "historical", actualAvgRp: 46000, forecastLowRp: 41000, forecastMidRp: 46000, forecastHighRp: 52000, supplyPressure: "Sedang", driverNote: "Awal musim hujan membatasi petikan di beberapa wilayah." },
      // Forecast 6 months
      { monthKey: "2026-12", monthLabel: "Desember 2026", shortLabel: "Des 26", kind: "forecast", forecastLowRp: 44000, forecastMidRp: 53000, forecastHighRp: 62000, supplyPressure: "Rendah", driverNote: "Permintaan akhir tahun naik; cuaca basah memperlambat pematangan buah." },
      { monthKey: "2027-01", monthLabel: "Januari 2027", shortLabel: "Jan 27", kind: "forecast", forecastLowRp: 49000, forecastMidRp: 59500, forecastHighRp: 71000, supplyPressure: "Rendah", driverNote: "Risiko rontok bunga & patek membuat suplai pasar induk ketat." },
      { monthKey: "2027-02", monthLabel: "Februari 2027", shortLabel: "Feb 27", kind: "forecast", forecastLowRp: 52000, forecastMidRp: 64000, forecastHighRp: 76000, supplyPressure: "Rendah", driverNote: "Permintaan Ramadan berpotensi mendorong rentang atas bila suplai terlambat." },
      { monthKey: "2027-03", monthLabel: "Maret 2027", shortLabel: "Mar 27", kind: "forecast", forecastLowRp: 38000, forecastMidRp: 49000, forecastHighRp: 61000, supplyPressure: "Sedang", driverNote: "Rentang lebar karena bergantung serentak-tidaknya panen sentra Jawa Timur." },
      { monthKey: "2027-04", monthLabel: "April 2027", shortLabel: "Apr 27", kind: "forecast", forecastLowRp: 25000, forecastMidRp: 33500, forecastHighRp: 42500, supplyPressure: "Tinggi", driverNote: "Risiko kelebihan pasokan tinggi jika banyak blok ditanam bersamaan di akhir Desember." },
      { monthKey: "2027-05", monthLabel: "Mei 2027", shortLabel: "Mei 27", kind: "forecast", forecastLowRp: 21500, forecastMidRp: 28500, forecastHighRp: 36000, supplyPressure: "Tinggi", driverNote: "Panen raya awal kemarau rawan menekan harga di tingkat pengumpul." },
      { monthKey: "2027-06", monthLabel: "Juni 2027", shortLabel: "Jun 27", kind: "forecast", forecastLowRp: 20500, forecastMidRp: 26500, forecastHighRp: 34000, supplyPressure: "Tinggi", driverNote: "Kelebihan pasokan sentra Jawa Timur menekan harga rawit merah." },
      { monthKey: "2027-07", monthLabel: "Juli 2027", shortLabel: "Jul 27", kind: "forecast", forecastLowRp: 21000, forecastMidRp: 27500, forecastHighRp: 35000, supplyPressure: "Tinggi", driverNote: "Panen berlanjut di sentra Blitar, Kediri, dan Lombok." },
      { monthKey: "2027-08", monthLabel: "Agustus 2027", shortLabel: "Agu 27", kind: "forecast", forecastLowRp: 26500, forecastMidRp: 33500, forecastHighRp: 41500, supplyPressure: "Sedang", driverNote: "Tekanan hama thrips kemarau mulai membatasi hasil petikan." },
      { monthKey: "2027-09", monthLabel: "September 2027", shortLabel: "Sep 27", kind: "forecast", forecastLowRp: 32500, forecastMidRp: 40000, forecastHighRp: 48500, supplyPressure: "Sedang", driverNote: "Suplai berangsur menipis saat petani beralih menyiapkan lahan baru." },
      { monthKey: "2027-10", monthLabel: "Oktober 2027", shortLabel: "Okt 27", kind: "forecast", forecastLowRp: 37000, forecastMidRp: 45000, forecastHighRp: 54000, supplyPressure: "Sedang", driverNote: "Keseimbangan harga kembali membaik menjelang musim hujan." },
      { monthKey: "2027-11", monthLabel: "November 2027", shortLabel: "Nov 27", kind: "forecast", forecastLowRp: 41000, forecastMidRp: 49500, forecastHighRp: 59000, supplyPressure: "Rendah", driverNote: "Hujan awal sering merontokkan bunga sehingga stok rawit mengetat." },
    ],
    annualBands: [
      { year: "2023", label: "2023", kind: "historical", lowRp: 28000, avgOrMidRp: 51500, highRp: 82000, dominantPressure: "Rendah", driverNote: "Kekeringan panjang El Niño memicu lonjakan rawit menembus Rp80rb/kg." },
      { year: "2024", label: "2024", kind: "historical", lowRp: 24500, avgOrMidRp: 46200, highRp: 74000, dominantPressure: "Sedang", driverNote: "Fluktuasi tajam antara awal musim hujan dan panen serentak Jawa Timur." },
      { year: "2025", label: "2025", kind: "historical", lowRp: 23000, avgOrMidRp: 44800, highRp: 69500, dominantPressure: "Sedang", driverNote: "Kelebihan pasokan tengah tahun tertahan oleh permintaan bumbu & sambal." },
      { year: "2026", label: "2026 (Aktual)", kind: "historical", lowRp: 26000, avgOrMidRp: 48900, highRp: 72000, dominantPressure: "Sedang", driverNote: "Menguat hingga Rp72rb saat Ramadan, lalu terkoreksi ke Rp26rb di Juli." },
      { year: "2027", label: "2027 (Prakiraan)", kind: "forecast", lowRp: 20500, avgOrMidRp: 42500, highRp: 76000, dominantPressure: "Sedang", driverNote: "Volatilitas tetap tertinggi; selisih puncak vs panen raya dapat melebihi Rp50rb/kg." },
    ],
  },
  cmb: {
    id: "cmb",
    name: "Cabai Merah Besar (CMB)",
    shortCode: "CMB",
    cycleDaysLabel: "75–85 hari setelah tanam",
    harvestWeeksOffset: 11,
    keySentras: "Batu, Malang, Sleman, Majalengka, Bandung",
    currentSpotPriceRp: 34500,
    twelveMonthAvgRp: 33100,
    volatilityNote:
      "Serapan terbesar berasal dari industri bumbu & katering; harga relatif lebih stabil dibanding rawit, tetapi sangat sensitif jika panen raya bersamaan di dataran tinggi.",
    series: [
      { monthKey: "2025-12", monthLabel: "Desember 2025", shortLabel: "Des 25", kind: "historical", actualAvgRp: 36500, forecastLowRp: 33500, forecastMidRp: 36500, forecastHighRp: 40000, supplyPressure: "Rendah", driverNote: "Permintaan katering & hotel akhir tahun meningkat." },
      { monthKey: "2026-01", monthLabel: "Januari 2026", shortLabel: "Jan 26", kind: "historical", actualAvgRp: 40500, forecastLowRp: 37000, forecastMidRp: 40500, forecastHighRp: 44500, supplyPressure: "Rendah", driverNote: "Kelembapan tinggi membuat sebagian buah busuk sebelum merah." },
      { monthKey: "2026-02", monthLabel: "Februari 2026", shortLabel: "Feb 26", kind: "historical", actualAvgRp: 39000, forecastLowRp: 35500, forecastMidRp: 39000, forecastHighRp: 43000, supplyPressure: "Rendah", driverNote: "Persiapan stok bumbu menjelang puasa." },
      { monthKey: "2026-03", monthLabel: "Maret 2026", shortLabel: "Mar 26", kind: "historical", actualAvgRp: 46000, forecastLowRp: 42000, forecastMidRp: 46000, forecastHighRp: 51000, supplyPressure: "Rendah", driverNote: "Puncak konsumsi bumbu olahan selama Ramadan." },
      { monthKey: "2026-04", monthLabel: "April 2026", shortLabel: "Apr 26", kind: "historical", actualAvgRp: 32000, forecastLowRp: 28500, forecastMidRp: 32000, forecastHighRp: 35500, supplyPressure: "Sedang", driverNote: "Penyesuaian permintaan pasca hari raya." },
      { monthKey: "2026-05", monthLabel: "Mei 2026", shortLabel: "Mei 26", kind: "historical", actualAvgRp: 28000, forecastLowRp: 25000, forecastMidRp: 28000, forecastHighRp: 31500, supplyPressure: "Sedang", driverNote: "Pasokan dataran tinggi Jawa Barat & Timur mulai masuk." },
      { monthKey: "2026-06", monthLabel: "Juni 2026", shortLabel: "Jun 26", kind: "historical", actualAvgRp: 23500, forecastLowRp: 20500, forecastMidRp: 23500, forecastHighRp: 26500, supplyPressure: "Tinggi", driverNote: "Panen melimpah menekan harga grosir." },
      { monthKey: "2026-07", monthLabel: "Juli 2026", shortLabel: "Jul 26", kind: "historical", actualAvgRp: 22000, forecastLowRp: 19000, forecastMidRp: 22000, forecastHighRp: 25000, supplyPressure: "Tinggi", driverNote: "Stok pasar induk jenuh akibat panen serempak." },
      { monthKey: "2026-08", monthLabel: "Agustus 2026", shortLabel: "Agu 26", kind: "historical", actualAvgRp: 26500, forecastLowRp: 23500, forecastMidRp: 26500, forecastHighRp: 29500, supplyPressure: "Sedang", driverNote: "Serapan industri sambal membantu menjaga batas bawah." },
      { monthKey: "2026-09", monthLabel: "September 2026", shortLabel: "Sep 26", kind: "historical", actualAvgRp: 30000, forecastLowRp: 27000, forecastMidRp: 30000, forecastHighRp: 33500, supplyPressure: "Sedang", driverNote: "Volume panen menurun di sentra dataran rendah." },
      { monthKey: "2026-10", monthLabel: "Oktober 2026", shortLabel: "Okt 26", kind: "historical", actualAvgRp: 33000, forecastLowRp: 29500, forecastMidRp: 33000, forecastHighRp: 36500, supplyPressure: "Sedang", driverNote: "Harga seimbang dengan biaya produksi harian." },
      { monthKey: "2026-11", monthLabel: "November 2026", shortLabel: "Nov 26", kind: "historical", actualAvgRp: 34500, forecastLowRp: 31000, forecastMidRp: 34500, forecastHighRp: 38500, supplyPressure: "Sedang", driverNote: "Pasokan stabil; awal hujan perlu waspada busuk buah." },
      // Forecast 6 months
      { monthKey: "2026-12", monthLabel: "Desember 2026", shortLabel: "Des 26", kind: "forecast", forecastLowRp: 33000, forecastMidRp: 38000, forecastHighRp: 43500, supplyPressure: "Rendah", driverNote: "Konsumsi akhir tahun dan kebutuhan industri pangan menguat." },
      { monthKey: "2027-01", monthLabel: "Januari 2027", shortLabel: "Jan 27", kind: "forecast", forecastLowRp: 35500, forecastMidRp: 41000, forecastHighRp: 47000, supplyPressure: "Rendah", driverNote: "Risiko patek pada buah besar biasanya memangkas hasil grade A." },
      { monthKey: "2027-02", monthLabel: "Februari 2027", shortLabel: "Feb 27", kind: "forecast", forecastLowRp: 38000, forecastMidRp: 44000, forecastHighRp: 51000, supplyPressure: "Rendah", driverNote: "Pembelian pra-Ramadan dari pasar induk dan pabrik bumbu." },
      { monthKey: "2027-03", monthLabel: "Maret 2027", shortLabel: "Mar 27", kind: "forecast", forecastLowRp: 31000, forecastMidRp: 37500, forecastHighRp: 44500, supplyPressure: "Sedang", driverNote: "Mulai terjadi persaingan suplai jika tanam akhir November serentak." },
      { monthKey: "2027-04", monthLabel: "April 2027", shortLabel: "Apr 27", kind: "forecast", forecastLowRp: 23000, forecastMidRp: 28500, forecastHighRp: 34500, supplyPressure: "Tinggi", driverNote: "Risiko kelebihan pasokan meningkat di sentra Jawa Timur & Jawa Barat." },
      { monthKey: "2027-05", monthLabel: "Mei 2027", shortLabel: "Mei 27", kind: "forecast", forecastLowRp: 20500, forecastMidRp: 25500, forecastHighRp: 31000, supplyPressure: "Tinggi", driverNote: "Panen raya awal kemarau; dianjurkan tanam bertahap atau kontrak serapan." },
      { monthKey: "2027-06", monthLabel: "Juni 2027", shortLabel: "Jun 27", kind: "forecast", forecastLowRp: 19500, forecastMidRp: 24000, forecastHighRp: 29500, supplyPressure: "Tinggi", driverNote: "Puncak pasokan dataran tinggi menekan harga pasar induk." },
      { monthKey: "2027-07", monthLabel: "Juli 2027", shortLabel: "Jul 27", kind: "forecast", forecastLowRp: 20000, forecastMidRp: 24500, forecastHighRp: 30000, supplyPressure: "Tinggi", driverNote: "Serapan pabrik saus menjaga harga bawah agar tidak jatuh lebih dalam." },
      { monthKey: "2027-08", monthLabel: "Agustus 2027", shortLabel: "Agu 27", kind: "forecast", forecastLowRp: 23500, forecastMidRp: 28000, forecastHighRp: 33500, supplyPressure: "Sedang", driverNote: "Stok panen kemarau berangsur menyusut di sentra Majalengka & Batu." },
      { monthKey: "2027-09", monthLabel: "September 2027", shortLabel: "Sep 27", kind: "forecast", forecastLowRp: 26500, forecastMidRp: 31500, forecastHighRp: 37000, supplyPressure: "Sedang", driverNote: "Harga berangsur pulih mengikuti permintaan katering dan industri bumbu." },
      { monthKey: "2027-10", monthLabel: "Oktober 2027", shortLabel: "Okt 27", kind: "forecast", forecastLowRp: 29000, forecastMidRp: 34500, forecastHighRp: 40500, supplyPressure: "Sedang", driverNote: "Keseimbangan suplai-permintaan kembali sehat di kisaran BEP aman." },
      { monthKey: "2027-11", monthLabel: "November 2027", shortLabel: "Nov 27", kind: "forecast", forecastLowRp: 31500, forecastMidRp: 37000, forecastHighRp: 43000, supplyPressure: "Rendah", driverNote: "Awal hujan meningkatkan kewaspadaan busuk buah pada cabai besar." },
    ],
    annualBands: [
      { year: "2023", label: "2023", kind: "historical", lowRp: 21500, avgOrMidRp: 34200, highRp: 48500, dominantPressure: "Sedang", driverNote: "Kenaikan biaya produksi & kemarau panjang mengangkat rata-rata tahunan." },
      { year: "2024", label: "2024", kind: "historical", lowRp: 20000, avgOrMidRp: 32500, highRp: 45500, dominantPressure: "Sedang", driverNote: "Serapan industri olahan menjaga harga tetap lebih tenang dibanding rawit." },
      { year: "2025", label: "2025", kind: "historical", lowRp: 19500, avgOrMidRp: 31800, highRp: 44000, dominantPressure: "Sedang", driverNote: "Panen dataran tinggi sempat membuat stok berlebih pada Juni–Juli." },
      { year: "2026", label: "2026 (Aktual)", kind: "historical", lowRp: 22000, avgOrMidRp: 33100, highRp: 46000, dominantPressure: "Sedang", driverNote: "Puncak Ramadan Rp46rb dan dasar pasokan tinggi Juli Rp22rb." },
      { year: "2027", label: "2027 (Prakiraan)", kind: "forecast", lowRp: 19500, avgOrMidRp: 32800, highRp: 51000, dominantPressure: "Sedang", driverNote: "Proyeksi tahunan relatif stabil; peluang terbaik pada Jan–Feb dan Okt–Nov." },
    ],
  },
};

export const SAMPLE_MARKET_QUESTIONS = [
  {
    id: "q-cached-crm",
    label: "Kapan harga rawit merah berisiko turun?",
    complexity: "cached" as const,
  },
  {
    id: "q-cached-cmk",
    label: "Berapa rentang harga keriting jika panen Februari 2027?",
    complexity: "cached" as const,
  },
  {
    id: "q-cloud-multi",
    label: "Bandingkan risiko tanam rawit merah vs keriting untuk panen Maret–Mei 2027",
    complexity: "deep" as const,
  },
];

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function getSymptomChips(lang: AppLanguage) {
  if (lang === "id") return SYMPTOM_CHIPS;
  return [
    { id: "sunken_dark_spots", label: "Sunken dark/brown spots on fruit", hints: ["anthracnose"] },
    { id: "yellow_curled_leaves", label: "Young leaves yellowing & curling upward", hints: ["leaf_curl_virus"] },
    { id: "frogeye_leaf_spots", label: "Circular leaf spots with pale gray centers", hints: ["cercospora"] },
    { id: "sudden_wilting", label: "Sudden wilting even though soil is moist", hints: ["bacterial_wilt"] },
    { id: "healthy_glossy", label: "Fruit & leaves look clean without spots", hints: ["healthy"] },
  ] as const;
}

const LOCAL_PATHOLOGY_LIBRARY_EN: Record<DiagnosisKey, PlantDiagnosisResult> = {
  anthracnose: {
    diagnosisKey: "anthracnose",
    diagnosisName: "Anthracnose / Fruit Rot (Colletotrichum spp.)",
    category: "Fungal",
    confidencePercent: 86,
    differentialDiagnoses: [
      "Unlike Cercospora leaf spot: anthracnose attacks fruit with sunken wet lesions and dark concentric rings.",
      "Unlike Phytophthora fruit rot: anthracnose lesion borders are sharper and often show orange spore masses in high humidity.",
    ],
    severityLevel: "Sedang",
    severityGuidance:
      "Active contagious phase, spreading rapidly during rain or heavy morning dew. Infected fruit sharply reduces marketable yield.",
    sprayingGuidance:
      "Apply targeted spraying only on affected blocks with rotating fungicide active ingredients (e.g., azoxystrobin or mancozeb/propineb). Avoid blanket spraying the whole plot if only a few plants show symptoms.",
    nextSteps: [
      "Pick and destroy (bury or dispose away from beds) all sunken or rotting pods so spores do not splash onto healthy fruit.",
      "Lower canopy humidity: clear weeds beneath mulch and ensure bed drainage channels flow freely.",
      "Spray contact/systemic fungicide in rotation during dry morning hours after dew clears; avoid spraying right before rain.",
      "Re-check young pods over the next 3–4 days to confirm new lesions stop appearing.",
    ],
    summarySimpleBahasa:
      "Key signs point to anthracnose fungal fruit rot triggered by wet conditions. Remove rotting pods immediately before spores spread, then apply targeted fungicide rotation only where needed.",
  },
  cercospora: {
    diagnosisKey: "cercospora",
    diagnosisName: "Cercospora Frog-Eye Leaf Spot",
    category: "Fungal",
    confidencePercent: 84,
    differentialDiagnoses: [
      "Unlike Anthracnose: Cercospora spots appear mainly on leaves with pale gray centers and reddish-brown borders ('frog-eye').",
      "Unlike Yellow Leaf Curl Virus: leaves do not curl upward rigidly; older lower leaves spot and drop early.",
    ],
    severityLevel: "Ringan",
    severityGuidance:
      "Early-to-moderate foliar infection; if left unchecked, premature lower leaf drop can reduce fruit sizing.",
    sprayingGuidance:
      "If spots are limited to lower older leaves, prune affected leaves first. Apply a copper- or chlorothalonil-based contact fungicide only if >15% of foliage is spotted.",
    nextSteps: [
      "Prune heavily spotted lower leaves and carry them out of the field.",
      "Avoid overhead evening watering so leaves do not stay wet overnight.",
      "Provide balanced potassium and calcium nutrition to strengthen leaf cell walls.",
      "If spotting continues spreading upward, spray contact fungicide evenly underneath leaves.",
    ],
    summarySimpleBahasa:
      "These circular gray-centered spots match Cercospora frog-eye leaf spot, common in humid weather transitions. Prune infected lower leaves and improve airflow before deciding on fungicide sprays.",
  },
  leaf_curl_virus: {
    diagnosisKey: "leaf_curl_virus",
    diagnosisName: "Yellow Leaf Curl Virus (Begomovirus & Thrips Vector)",
    category: "Virus & Vector",
    confidencePercent: 88,
    differentialDiagnoses: [
      "Unlike Anthracnose or Cercospora: no sunken necrotic spots appear; young shoots turn yellow-mosaic and curl tightly.",
      "Note: upward boat-like curling with silvery undersides points to thrips/mites, often co-occurring with whitefly-transmitted Begomovirus.",
    ],
    severityLevel: "Berat",
    severityGuidance:
      "Systemic viral infection cannot be cured with fungicides. Priority is stopping whiteflies and thrips from carrying the virus to healthy neighboring plants.",
    sprayingGuidance:
      "Do NOT spray fungicides for these symptoms—the cause is not fungal. Control insect vectors (whitefly/thrips) selectively using yellow sticky traps and rotated insecticides (abamectin/imidacloprid per label).",
    nextSteps: [
      "Rogue and bag severely stunted young plants (<35 DAT) so they do not act as a virus reservoir.",
      "Install yellow sticky traps (20–30 traps/ha) to capture flying whiteflies.",
      "Inspect shoot undersides: if thrips or mites are present, apply targeted late-afternoon spraying to shoots and leaf undersides.",
      "Support healthy surrounding plants with balanced foliar nutrients to maintain vigor.",
    ],
    summarySimpleBahasa:
      "Yellow mosaic mottling and curled shoots indicate viral infection spread by sap-sucking whiteflies or thrips. Do not waste fungicide; deploy yellow sticky traps and control the insect vectors.",
  },
  bacterial_wilt: {
    diagnosisKey: "bacterial_wilt",
    diagnosisName: "Bacterial Wilt / Fusarium Wilt",
    category: "Bacterial",
    confidencePercent: 78,
    differentialDiagnoses: [
      "Unlike drought stress: plants remain wilted in cool morning hours even when bed soil is moist.",
      "Quick field test: cut the lower stem and suspend in clear water—milky white bacterial ooze streaming out within 2 minutes confirms Bacterial Wilt (Ralstonia).",
    ],
    severityLevel: "Berat",
    severityGuidance:
      "Infection blocks water-conducting vessels in the stem and can spread downstream via irrigation runoff.",
    sprayingGuidance:
      "Foliar spraying does not cure vascular wilt. Avoid watering or channeling runoff from wilted plants toward healthy rows.",
    nextSteps: [
      "Perform the 2-minute clear-glass stem ooze test to distinguish bacterial vs Fusarium wilt.",
      "Remove completely wilted plants with root soil intact and treat the planting hole with dolomite lime or Trichoderma biocontrol.",
      "Pause high-nitrogen urea applications temporarily as excess nitrogen speeds tissue decay.",
      "Improve furrow drainage so roots never sit in standing water.",
    ],
    summarySimpleBahasa:
      "Sudden wilting in moist soil points to blocked stem vessels caused by soil bacteria or fungi. Do not spray leaves; run the stem-in-water test and isolate the planting hole.",
  },
  healthy: {
    diagnosisKey: "healthy",
    diagnosisName: "Healthy Chili Crop",
    category: "Healthy",
    confidencePercent: 90,
    differentialDiagnoses: [
      "No sunken anthracnose lesions, Cercospora frog-eye spots, or viral leaf curl mosaic detected.",
    ],
    severityLevel: "Sehat",
    severityGuidance:
      "Canopy and fruit look vigorous and clean. Continue regular scouting every 3–4 days, especially after heavy rain.",
    sprayingGuidance:
      "No curative chemical spray is needed right now. Save input costs by maintaining field sanitation and balanced fertilization.",
    nextSteps: [
      "Continue inspecting shoot undersides regularly for early thrips or whitefly presence.",
      "Keep bed furrows clear of weeds so humidity around ripening pods stays low.",
      "Maintain adequate potassium and calcium nutrition through flowering and fruit fill.",
    ],
    summarySimpleBahasa:
      "Your chili crop looks healthy with vibrant green foliage and glossy unblemished pods. No extra spray is needed—keep up routine sanitation and post-rain scouting.",
  },
  uncertain: {
    diagnosisKey: "uncertain",
    diagnosisName: "Closer Photo Needed",
    category: "Retake Needed",
    confidencePercent: 52,
    differentialDiagnoses: [
      "Lighting is too dim or focus too soft to separate anthracnose from Cercospora spotting.",
    ],
    severityLevel: "Ringan",
    severityGuidance:
      "Severity cannot be confirmed from this frame alone. Select visible symptom tags on the left or take a closer photo.",
    sprayingGuidance:
      "Hold off on spraying until the problem is clearly confirmed so input money is not wasted.",
    nextSteps: [
      "Take a close-up photo 15–20 cm away facing a single affected leaf or pod.",
      "Avoid casting hand shadows over the lesion; use morning or midday daylight.",
      "Select the closest matching symptom tags on the left panel.",
    ],
    summarySimpleBahasa:
      "The photo is not clear enough to distinguish the exact issue reliably. Capture a closer shot of one affected leaf or pod, or check matching symptoms on the left.",
  },
};

export function getPathologyLibrary(lang: AppLanguage): Record<DiagnosisKey, PlantDiagnosisResult> {
  return lang === "en" ? LOCAL_PATHOLOGY_LIBRARY_EN : LOCAL_PATHOLOGY_LIBRARY;
}

export function getHeldOutTestSet(lang: AppLanguage): HeldOutSampleCase[] {
  if (lang === "id") return HELD_OUT_TEST_SET;
  const enMap: Record<string, { title: string; organ: "Buah" | "Daun" | "Tanaman"; gtLabel: string; hint: string }> = {
    "sample-anthracnose": {
      title: "Red Chili Pod — Sunken Lesions (Anthracnose)",
      organ: "Buah",
      gtLabel: "Anthracnose / Fruit Rot (Colletotrichum spp.)",
      hint: "Circular sunken dark brown-black lesions on mature red pod.",
    },
    "sample-virus": {
      title: "Young Shoots — Yellow Mosaic & Leaf Curl",
      organ: "Daun",
      gtLabel: "Yellow Leaf Curl Virus (Begomovirus & Thrips Vector)",
      hint: "Young leaves showing yellow mosaic mottling and upward curling.",
    },
    "sample-cercospora": {
      title: "Mid-Canopy Leaf — Frog-Eye Spots",
      organ: "Daun",
      gtLabel: "Cercospora Frog-Eye Leaf Spot",
      hint: "Round brown-rimmed spots with pale gray centers and yellow halos.",
    },
    "sample-healthy": {
      title: "Chili Canopy — Healthy Condition",
      organ: "Tanaman",
      gtLabel: "Healthy Chili Crop",
      hint: "Glossy red and green pods free of lesions with uniform green leaves.",
    },
  };
  return HELD_OUT_TEST_SET.map((s) => {
    const tr = enMap[s.id];
    if (!tr) return s;
    return {
      ...s,
      title: tr.title,
      groundTruthLabel: tr.gtLabel,
      visualHint: tr.hint,
    };
  });
}

export function getVarietyLocalized(id: ChiliVarietyId, lang: AppLanguage): ChiliVarietyProfile {
  const base = CHILI_VARIETIES[id];
  if (lang === "id") return base;

  const enMeta: Record<
    ChiliVarietyId,
    { name: string; cycleDaysLabel: string; volatilityNote: string }
  > = {
    cmk: {
      name: "Curly Red Chili (CMK)",
      cycleDaysLabel: "75–85 days after transplanting",
      volatilityNote:
        "Prices typically strengthen in peak rainy months (Jan–Feb) as anthracnose limits supply, then soften during dry-season harvest gluts.",
    },
    crm: {
      name: "Red Bird's Eye Chili (CRM)",
      cycleDaysLabel: "80–95 days after transplanting",
      volatilityNote:
        "Most volatile chili type: prices can spike above IDR 75,000/kg when weather disrupts picking, yet drop toward IDR 20,000/kg during synchronized East Java harvests.",
    },
    cmb: {
      name: "Large Red Chili (CMB)",
      cycleDaysLabel: "75–85 days after transplanting",
      volatilityNote:
        "Strong demand from sauce processors and catering keeps swings milder than bird's eye, though synchronized highland harvests still trigger gluts.",
    },
  };

  const monthEnMap: Record<string, { monthLabel: string; shortLabel: string }> = {
    "2025-12": { monthLabel: "December 2025", shortLabel: "Dec 25" },
    "2026-01": { monthLabel: "January 2026", shortLabel: "Jan 26" },
    "2026-02": { monthLabel: "February 2026", shortLabel: "Feb 26" },
    "2026-03": { monthLabel: "March 2026", shortLabel: "Mar 26" },
    "2026-04": { monthLabel: "April 2026", shortLabel: "Apr 26" },
    "2026-05": { monthLabel: "May 2026", shortLabel: "May 26" },
    "2026-06": { monthLabel: "June 2026", shortLabel: "Jun 26" },
    "2026-07": { monthLabel: "July 2026", shortLabel: "Jul 26" },
    "2026-08": { monthLabel: "August 2026", shortLabel: "Aug 26" },
    "2026-09": { monthLabel: "September 2026", shortLabel: "Sep 26" },
    "2026-10": { monthLabel: "October 2026", shortLabel: "Oct 26" },
    "2026-11": { monthLabel: "November 2026", shortLabel: "Nov 26" },
    "2026-12": { monthLabel: "December 2026", shortLabel: "Dec 26" },
    "2027-01": { monthLabel: "January 2027", shortLabel: "Jan 27" },
    "2027-02": { monthLabel: "February 2027", shortLabel: "Feb 27" },
    "2027-03": { monthLabel: "March 2027", shortLabel: "Mar 27" },
    "2027-04": { monthLabel: "April 2027", shortLabel: "Apr 27" },
    "2027-05": { monthLabel: "May 2027", shortLabel: "May 27" },
    "2027-06": { monthLabel: "June 2027", shortLabel: "Jun 27" },
    "2027-07": { monthLabel: "July 2027", shortLabel: "Jul 27" },
    "2027-08": { monthLabel: "August 2027", shortLabel: "Aug 27" },
    "2027-09": { monthLabel: "September 2027", shortLabel: "Sep 27" },
    "2027-10": { monthLabel: "October 2027", shortLabel: "Oct 27" },
    "2027-11": { monthLabel: "November 2027", shortLabel: "Nov 27" },
  };

  const annualNoteEnMap: Record<ChiliVarietyId, Record<string, string>> = {
    cmk: {
      "2023": "Late-year El Niño drought drove Q4 price spikes.",
      "2024": "Mid-year bumper harvests softened prices before a Q4 recovery.",
      "2025": "Dry-season supply stayed steady; wet-season rains lifted early-year averages.",
      "2026": "March Ramadan peak (IDR 52k) followed by June–July harvest glut (IDR 22.5k).",
      "2027": "Wide annual band between pre-Ramadan peak (Feb) and mid-year glut (Jun–Jul).",
    },
    crm: {
      "2023": "Extended El Niño dryness pushed bird's eye chili above IDR 80k/kg.",
      "2024": "Sharp swings between early rainy-season scarcity and East Java peak harvests.",
      "2025": "Mid-year oversupply cushioned partially by chili sauce processor demand.",
      "2026": "Rallied to IDR 72k in March, then corrected to IDR 26k in July.",
      "2027": "Highest annual volatility; peak-to-trough spread may exceed IDR 50k/kg.",
    },
    cmb: {
      "2023": "Higher input costs and dry-season tightening lifted the annual average.",
      "2024": "Industrial sauce demand kept price swings calmer than bird's eye chili.",
      "2025": "Highland harvest overlap triggered brief June–July wholesale gluts.",
      "2026": "Ramadan peak at IDR 46k and July oversupply floor near IDR 22k.",
      "2027": "Relatively balanced annual outlook; strongest windows in Jan–Feb and Oct–Nov.",
    },
  };

  return {
    ...base,
    name: enMeta[id].name,
    cycleDaysLabel: enMeta[id].cycleDaysLabel,
    volatilityNote: enMeta[id].volatilityNote,
    series: base.series.map((pt) => {
      const m = monthEnMap[pt.monthKey];
      const driverEn =
        pt.supplyPressure === "Tinggi"
          ? "High seasonal harvest volume risks downward farm-gate price pressure."
          : pt.supplyPressure === "Rendah"
          ? "Tighter weather-affected supply alongside stronger seasonal demand."
          : "Balanced regional supply and wholesale market demand.";
      return {
        ...pt,
        monthLabel: m?.monthLabel ?? pt.monthLabel,
        shortLabel: m?.shortLabel ?? pt.shortLabel,
        driverNote: driverEn,
      };
    }),
    annualBands: base.annualBands.map((band) => ({
      ...band,
      label:
        band.year === "2026"
          ? "2026 (Actual)"
          : band.year === "2027"
          ? "2027 (Forecast)"
          : band.label,
      driverNote: annualNoteEnMap[id][band.year] ?? band.driverNote,
    })),
  };
}

export function getSampleMarketQuestions(lang: AppLanguage) {
  if (lang === "id") return SAMPLE_MARKET_QUESTIONS;
  return [
    {
      id: "q-cached-crm",
      label: "When is bird's eye chili (CRM) price most likely to drop?",
      complexity: "cached" as const,
    },
    {
      id: "q-cached-cmk",
      label: "What is the curly chili (CMK) price range for a February 2027 harvest?",
      complexity: "cached" as const,
    },
    {
      id: "q-cloud-multi",
      label: "Compare planting risk between bird's eye and curly chili for March–May 2027 harvest",
      complexity: "deep" as const,
    },
  ];
}
