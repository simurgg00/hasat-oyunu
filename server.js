const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');
const { TikTokLiveConnection, WebcastEvent } = require('tiktok-live-connector');

// TIKTOK_USER'a virgülle birden fazla hesap yazılabilir: hesap1,hesap2
const HESAPLAR = (process.env.TIKTOK_USER || 'simurgg00').split(',').map(h => h.trim().replace('@', '')).filter(Boolean);
const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));

let sira = 0;
let bekliyor = null;
function tekrarDene() {
  if (!bekliyor) bekliyor = setTimeout(() => { bekliyor = null; baglan(); }, 20000);
}
// Hesapları sırayla dener, yayında olana bağlanır
function baglan() {
  const ad = HESAPLAR[sira++ % HESAPLAR.length];
  const tiktok = new TikTokLiveConnection(ad, {
    signApiKey: process.env.SIGN_API_KEY,
    processInitialData: false
  });
  olaylar(tiktok);
  tiktok.connect()
    .then(() => console.log('Bağlandı: @' + ad))
    .catch(e => { console.log('Bağlanamadı @' + ad + ':', e.message); tekrarDene(); });
}
const kim = d => ({
  uniqueId: d.user?.displayId || d.user?.uniqueId || d.uniqueId,
  nickname: d.user?.nickname || d.nickname
});

function olaylar(tiktok) {
  tiktok.on(WebcastEvent.GIFT, d => {
    const g = {
      ...kim(d),
      giftId: Number(d.giftId),
      giftName: d.gift?.name || d.giftDetails?.giftName || d.extendedGiftInfo?.name || d.giftName || '',
      giftType: d.gift?.type ?? d.giftDetails?.giftType ?? d.giftType,
      repeatCount: d.repeatCount,
      repeatEnd: !!d.repeatEnd
    };
    if (g.giftType !== 1 || g.repeatEnd) console.log('HEDİYE', g.giftId, g.giftName || '(adı yok)', 'x' + g.repeatCount);
    io.emit('gift', g);
  });
  tiktok.on(WebcastEvent.LIKE, d => io.emit('like', { ...kim(d), likeCount: d.likeCount || d.count }));
  tiktok.on(WebcastEvent.FOLLOW, d => io.emit('follow', kim(d)));
  tiktok.on('disconnected', () => { console.log('Bağlantı koptu'); tekrarDene(); });
  tiktok.on('error', e => console.log('Hata:', e?.info || e?.message || e));
}

server.listen(process.env.PORT || 3000, () => { console.log('Sunucu açık'); baglan(); });
