const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');
const { TikTokLiveConnection, WebcastEvent } = require('tiktok-live-connector');

const KULLANICI = process.env.TIKTOK_USER || 'simurgg00';
const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));

const tiktok = new TikTokLiveConnection(KULLANICI, {
  signApiKey: process.env.SIGN_API_KEY,
  processInitialData: false
});

let bekliyor = null;
function tekrarDene() {
  if (!bekliyor) bekliyor = setTimeout(() => { bekliyor = null; baglan(); }, 30000);
}
function baglan() {
  tiktok.connect()
    .then(() => console.log('Bağlandı: @' + KULLANICI))
    .catch(e => { console.log('Bağlanamadı:', e.message); tekrarDene(); });
}
const kim = d => ({
  uniqueId: d.user?.uniqueId || d.uniqueId,
  nickname: d.user?.nickname || d.nickname
});

tiktok.on(WebcastEvent.GIFT, d => {
  const g = {
    ...kim(d),
    giftId: Number(d.giftId),
    giftName: d.giftDetails?.giftName || d.extendedGiftInfo?.name || d.giftName || '',
    giftType: d.giftDetails?.giftType ?? d.giftType,
    repeatCount: d.repeatCount,
    repeatEnd: !!d.repeatEnd
  };
  if (g.giftType !== 1 || g.repeatEnd) console.log('HEDİYE', g.giftId, g.giftName, 'x' + g.repeatCount);
  io.emit('gift', g);
});
tiktok.on(WebcastEvent.LIKE, d => io.emit('like', { ...kim(d), likeCount: d.likeCount }));
tiktok.on(WebcastEvent.FOLLOW, d => io.emit('follow', kim(d)));
tiktok.on('disconnected', () => { console.log('Bağlantı koptu'); tekrarDene(); });
tiktok.on('error', e => console.log('Hata:', e?.info || e?.message || e));

server.listen(process.env.PORT || 3000, () => { console.log('Sunucu açık'); baglan(); });
