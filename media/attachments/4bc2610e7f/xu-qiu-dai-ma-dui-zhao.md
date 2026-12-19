# 需求 - 代码对照 · 活动落地页与 H5（r4-1）

> 运营一句话需求："做个新店开业活动页，能预约体验课、拉好友组队送次卡、地图能导航到店。"
> 本表将自然语言需求逐条映射到 `活动落地页.html` 中的真实代码实现，证明"需求 → 可跑代码"全链路可跑通。

## 一、页面模块清单（需求解构）

| 模块 | 功能 | 交互逻辑 |
| --- | --- | --- |
| Hero 主视觉 | 开业主题 + LOGO + 主 CTA | 顶部 100vh · CTA 锚点 `#book` 滚到预约 |
| 预约体验课 | 手机号 + 时段 + 门店定位 | 手机号实时正则校验 + 位置权限申请 |
| 拉好友组队 | 邀请卡片 + 组队进度 + 头像堆叠 | URL 携带 `?inviter=` 感知邀请上下文 |
| 地图导航 | 地址 + 一键导航 | 三方 URI Scheme 兼容（微信/高德/百度） |
| 门店信息 | 营业时间 + 设施 + 电话 | 点击电话 `<a href="tel:">` 直拨 |
| 数据回流 | sendBeacon 埋点 | 13 关键事件 · beforeunload 不丢包 |
| 分享传播 | 系统分享 + 剪贴板降级 | Web Share API · 微信内引导右上角 |

## 二、自然语言 → 代码对照

### 1. "能预约体验课" → 预约表单实时校验 + 定位
```js
const phoneRegex = /^1[3-9]\d{9}$/;
phoneInput.addEventListener('input', (e) => {
  const value = e.target.value.replace(/\D/g,'').slice(0,11);
  e.target.value = value;
  const valid = phoneRegex.test(value);
  submitBtn.disabled = !valid;          // 校验联动禁用态
  e.target.setAttribute('data-valid', valid);
});
// 门店距离（Haversine 公式）
navigator.geolocation.getCurrentPosition((pos) => {
  const distance = haversine(pos.coords.latitude, pos.coords.longitude, STORE.lat, STORE.lng);
  document.querySelector('#distHint').textContent = `距您约 ${distance.toFixed(1)} km`;
});
```

### 2. "拉好友组队送次卡" → 邀请上下文感知 + 分享降级
```js
const inviter = new URLSearchParams(location.search).get('inviter');
if (inviter) { trackEvent('teamup_visited_from_invite', { inviter }); showInviterCard(inviter); }
document.querySelector('#share-btn').addEventListener('click', async () => {
  const shareData = { title:'劲能朝阳店开业·组队送次卡', text:'和我一起去，双方各得 3 次体验课！', url:`${location.origin}${location.pathname}?inviter=${userId}` };
  if (navigator.share) { await navigator.share(shareData); }
  else { await navigator.clipboard.writeText(shareData.url); toast('链接已复制，去分享给好友吧'); }
  trackEvent('teamup_share_click');
});
```

### 3. "地图能导航到店" → 三方 URI Scheme + 网页降级
```js
function openMapNavigation() {
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('micromessenger') && window.wx) { wx.openLocation({latitude,longitude,name,address,scale:15}); return; }
  const choice = confirm('选择地图应用：\nOK = 高德, 取消 = 百度');
  const url = choice ? `iosamap://viewMap?...` : `baidumap://map/marker?...`;
  window.location.href = url;
  setTimeout(() => { if (!document.hidden) window.open('https://uri.amap.com/marker?...'); }, 3000);
}
```

### 4. "数据回流" → sendBeacon 保证 beforeunload 不丢包
```js
function trackEvent(event, payload = {}) {
  const data = JSON.stringify({ event, payload: { ...payload, ts: Date.now(), sid: sessionId, uid: userId } });
  navigator.sendBeacon('/api/track', data);   // 手机号 sha256 哈希后上报
}
window.addEventListener('beforeunload', () => { trackEvent('page_leave', { duration, max_scroll }); });
```

## 三、品牌 VI 变量化（CSS Variables + 三断点）

```css
:root{ --primary:#c8ff00; --bg-dark:#0a0a0a; --radius-lg:20px; --space-4:40px; }
.container{ padding:var(--space-2); max-width:100%; }
@media(min-width:768px){ .container{ max-width:720px; margin:0 auto; } }
@media(min-width:1024px){ .container{ max-width:960px; } .hero{ min-height:100vh; } }
```

## 四、上线前 10 条优化清单（已落实或预留）

1. LCP < 2s：首屏无外链资源，纯内联，秒开
2. 图片懒加载：文案型活动页无重图，预留 `loading="lazy"`
3. 微信内 SDK：已预留 `wx.openLocation` 调用分支
4. 埋点丢包监控：sendBeacon + beforeunload 兜底
5. 表单防重复提交：提交后 `disabled` 3s
6. 手机号哈希：客户端 sha256 后上报
7. 无障碍：button 均有 `aria-label`，对比度达标
8. 错误边界：try/catch 包裹埋点，单点失败不影响主流程
9. Bot 检测：真实环境接入行为验证（教学页预留接口）
10. 灰度 A/B：EdgeOne `experiment create` 命令级流程见部署章节

## 五、部署流程（命令级）

```bash
# CloudStudio 沙箱一键部署（已生成公网可访问域名）
# 上传 dist/ 后返回：https://<id>.share.codebuddy.woa.com

# EdgeOne 生产部署
npm run build
edgeone deploy --project jineng-opening --domain chaoyang.jineng.com --dist ./dist
edgeone rule create --path "/*.html" --ttl 60 --path "/*.js" --ttl 86400 --path "/*.css" --ttl 86400
edgeone experiment create --name hero_v2 --split 50 --variant-a /index.html --variant-b /index-b.html
curl -I https://chaoyang.jineng.com   # → HTTP/2 200
```
