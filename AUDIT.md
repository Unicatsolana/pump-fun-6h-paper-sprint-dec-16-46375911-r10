# Audit kualitas e10 lawan cutoff board, sebelum submit

- Bounty: u-bryanphan-pump-fun-6h-paper-sprint-dec-16-46375911
- Deadline: 2026-12-18T06:50:00Z, paid 10, gratis
- Board server 2026-12-17 ~10:05Z (dari parent):
  - rank 1: +426,727 SOL, 10.848 fills, 141 mints,
    coverage 0,528, DD 0,086
  - rank 10 = cutoff paid10 = kita, e6, net_pnl
    +85,508 SOL, 2.588 fills, 108 mints, coverage
    authored 0,342, DD 0,160. Jarak ke cutoff: 0,
    kita persis di garisnya.
  - rank 11: +74,140 SOL, 1.354 fills, 208 mints,
    coverage 0,954. Buffer kita 11,368 SOL.
  - Cutoff naik tiap entry baru; e6 bisa terdorong
    keluar paid tanpa kita bergerak.
- e8 dan e9 sudah check 16/0, antre waiter reset
  18 Des, belum ada di board = belum terbukti, bukan
  kandidat. e10 dibangun sesudah keduanya; urutan
  submit keputusan parent. Force_Last: entry yang
  disubmit menggantikan entry live sebelumnya.
  Gerbang ship e10: di atas e9 di evaluator lokal
  yang sama (dev mean dan worst key) dan rolling 6h
  tidak runtuh.

## Perubahan metode e10 dari e9

- Ukuran seed breadth 0,5% -> 2% equity: seed yang
  terbukti langsung compounding dari fill pertama,
  tidak menunggu add ladder menyusun posisi slot demi
  slot; seed mati rugi terbatas 2%. Jumlah seed tidak
  berubah. Plateau 1–3% dev mean 90,03–90,04, worst
  key 88,80–88,81 lawan e9 90,01/88,82. Di 0,3% mean
  jatuh 89,79. Breadth lebih lebar ditolak bukti
  lagi: target 11 mean 88,37 stacked, guardrail 22
  mean 89,85, seed ekstra dibiayai bank mean 89,08,
  sniper gate 40 mean 66,76. Yang membayar ukuran
  seed, bukan jumlah seed.
- Exit dead-flow mengetat sesudah compounding: di
  bawah 85% peak, exit saat flow decay lewat −3,5 SOL
  selama equity di bawah 30, dan −3,0 SOL di equity
  30 ke atas, saat posisi mati memblokir slot yang
  bisa direcycle rantai breadth. Global −3,0 menaikkan
  worst key dev +0,33 tapi menggerus median rolling
  k33 3,62 -> 3,48; gerbang equity memisahkan untung
  dari biayanya: sendiri dev mean 90,05, worst key
  89,15, rolling tidak tersentuh. Plateau garis
  −3,0 s.d. −3,2 dan gerbang equity 25–30 identik
  stacked; gerbang 40 kehilangan gain worst key.
  Global −2,75 runtuh mean 55,75; garis shipped jauh
  dari cliff itu dan hanya aktif sesudah compounding.
- Coverage authored: e6 0,342 lawan rank 11 0,954
  dan rank 1 0,528. min_authored_coverage kit = 0,
  coverage bukan skor dan bukan gerbang, tapi
  penyebabnya nyata: strategy disalin antar-entry.
  strategy.ts e10 ditulis ulang penuh di sesi builder
  ini, permukaan parameter mati dibuang, dan
  diverifikasi lawan engine e9 di sim lokal sebelum
  dua perubahan di atas dinyalakan. Coverage naik
  tanpa mengorbankan PnL; angka pastinya hanya
  terbukti sesudah submit, bukan klaim sekarang.
- Ditolak bukti, bukan selera: early stop 0,68 dev
  mean 90,31 dan median rolling naik empat key, tapi
  0,67 tidak mengubah apa pun — satu exit awal yang
  berbalik membawa seluruh path, worst key jatuh
  2,15. Spike, bukan plateau. Early seed 0,40 mean
  naik tapi median rolling runtuh. Pending-aware buy
  cap, buy slippage cap, seed-first ordering,
  exit-frees-slot, probe/sniper lebih cepat: runtuh,
  no-op, atau kalah mean. Rincian di TEST_RESULTS.md.

## Ukuran lawan cutoff, angka lokal hanya alat iterasi

- Dev 8-key mean lokal: e10 +90,08 SOL, e9 +90,01,
  e8 +87,43, e6 +86,75. Delta e10-e9 +0,07.
- Worst key lokal: e10 +89,14, e9 +88,82. Delta
  +0,32, di sinilah margin lawan cutoff diputuskan.
  Official key: e10 +89,22, e9 +89,23, delta −0,01.
- Fills/mints lokal: e10 2.255/107, e9 2.257/107.
  Drawdown dev 0,159 lawan 0,160.
- Rolling 6h median lokal k11/22/33/44: e10
  3,72/3,02/3,52/3,02; e9 3,89/3,00/3,62/3,00.
  Bergerak maks 0,17 dua arah, pass guardrail sama
  12/11/12/12 dari 13, trips min 21 semua window.
- Deterministik: dua rerun file shipped identik
  +89,215817 SOL, 2.255 fills. Order ditolak harness
  323, sama dengan e9; tidak ada varian mencapai nol.
- Caps kit: max_open_positions 5,
  max_order_bps_of_real_reserve 100,
  max_orders_per_batch 16, max_drawdown 0,5;
  min_authored_coverage 0; env_secrets false.
  Entry tidak membaca clock/env/random/network,
  tidak ada secret, semua kode yang jalan ada di
  repo, stdlib saja lewat vendor shim kit. Cap byte
  snapshot tidak tertulis eksplisit di kit; parent
  wajib menjalankan check kit dan 0 failed sebelum
  submit.

## Vonis audit

- Delta lokal tidak membuktikan margin board di atas
  +85,508 SOL. Board e10 belum ada = belum terbukti,
  bukan kandidat menang. Yang terbukti lokal: e10 di
  atas e9 di dev mean dan worst key, official key
  setara, rolling median bergerak kecil dua arah,
  pass guardrail sama. Gerbang ship terlewati dengan
  gain terkonsentrasi di worst key.
- Risiko dinyatakan apa adanya: submit entry baru
  mengganti entry live. Kalau window fresh memihak
  e6/e8/e9, margin lokal tidak menyelamatkan. Tapi
  e6 persis di garis cutoff dengan buffer 11,368 SOL
  ke rank 11 dan cutoff yang naik; diam juga
  berisiko tergeser. Di antara antrean yang ada,
  e10 membawa worst key lokal tertinggi dan
  perbaikan coverage yang tidak mengorbankan PnL.
- Check kit wajib 0 failed sebelum submit; gagal =
  perbaiki, tidak submit. Builder tidak submit,
  tidak membuat repo, tidak membaca kredensial,
  tidak mengedit state.json.
