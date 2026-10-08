// Web preview on a desktop: show the app inside an iPhone sized frame (393 × 852 pt) instead of stretching it
// across the window. The app itself runs in an iframe, so it gets a real phone width and its sheets stay inside.
// Phones and narrow windows get the app directly; add ?full to the URL to skip the frame on a desktop.
const W = 393, H = 852, TOP = 54, BOTTOM = 26, BEZEL = 12;

export function shouldFramePhone() {
  if (typeof window === 'undefined' || window.top !== window.self) return false;
  if (new URLSearchParams(window.location.search).has('full')) return false;
  return window.innerWidth >= 640;
}

export function mountPhoneFrame() {
  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const paper = dark ? '#0F0F10' : '#F3F1EC', ink = dark ? '#F3F1EC' : '#121212';
  document.title = 'Bakas';
  document.body.style.cssText = `margin:0;height:100vh;overflow:hidden;background:${dark ? '#202022' : '#D9D5CC'};display:flex;align-items:center;justify-content:center;font-family:-apple-system,"SF Pro Text","Segoe UI",sans-serif`;
  document.getElementById('root')?.remove();

  const phone = document.createElement('div');
  phone.style.cssText = `position:relative;width:${W}px;height:${H}px;padding:${BEZEL}px;border-radius:${56 + BEZEL}px;background:#0A0A0A;box-shadow:0 0 0 2px #2E2E30,0 30px 80px rgba(0,0,0,.35);flex:none;transform-origin:center`;

  const screen = document.createElement('div');
  screen.style.cssText = `position:relative;width:${W}px;height:${H}px;border-radius:56px;overflow:hidden;background:${paper};display:flex;flex-direction:column`;

  // status bar with the time and the Dynamic Island, so the app starts below it like on a real iPhone
  const status = document.createElement('div');
  status.style.cssText = `height:${TOP}px;flex:none;position:relative;color:${ink};font-weight:600;font-size:16px`;
  status.innerHTML = `<span style="position:absolute;left:48px;top:18px">9:41</span>`
    + `<span style="position:absolute;left:50%;top:11px;width:124px;height:36px;margin-left:-62px;border-radius:20px;background:#000"></span>`
    + `<svg style="position:absolute;right:30px;top:21px" width="66" height="13" viewBox="0 0 66 13" fill="${ink}"><rect x="0" y="8" width="3" height="5" rx="1"/><rect x="5" y="6" width="3" height="7" rx="1"/><rect x="10" y="3" width="3" height="10" rx="1"/><rect x="15" y="0" width="3" height="13" rx="1"/><path d="M31 3.2c2.6 0 5 1 6.8 2.7l1.2-1.3A11.3 11.3 0 0 0 31 1.4 11.3 11.3 0 0 0 23 4.6l1.2 1.3A9.6 9.6 0 0 1 31 3.2Zm0 3.6c1.6 0 3 .6 4.2 1.6l1.2-1.3A7.8 7.8 0 0 0 31 5a7.8 7.8 0 0 0-5.4 2.1l1.2 1.3c1.1-1 2.6-1.6 4.2-1.6Zm0 3.6c.6 0 1.2.2 1.6.6L31 12.8l-1.6-1.8c.4-.4 1-.6 1.6-.6Z"/><rect x="44" y="1" width="20" height="11" rx="3.5" fill="none" stroke="${ink}" stroke-opacity=".45"/><rect x="46" y="3" width="15" height="7" rx="2"/><rect x="64.5" y="4.5" width="1.5" height="4" rx=".7" fill-opacity=".45"/></svg>`;

  const frame = document.createElement('iframe');
  frame.src = window.location.pathname + window.location.search + window.location.hash;
  frame.title = 'Bakas';
  frame.allow = 'geolocation';
  frame.style.cssText = `border:0;width:${W}px;flex:1;display:block;background:${paper}`;

  const home = document.createElement('div');
  home.style.cssText = `height:${BOTTOM}px;flex:none;display:flex;align-items:center;justify-content:center`;
  home.innerHTML = `<span style="width:134px;height:5px;border-radius:3px;background:${ink};opacity:.85"></span>`;

  screen.append(status, frame, home);
  phone.append(screen);
  document.body.append(phone);

  // shrink to fit short windows
  const fit = () => {
    const k = Math.min(1, (window.innerHeight - 32) / (H + BEZEL * 2), (window.innerWidth - 32) / (W + BEZEL * 2));
    phone.style.transform = `scale(${k})`;
  };
  fit();
  window.addEventListener('resize', fit);

  // keep the address bar in step with the screen shown inside the phone, so a reload returns there
  setInterval(() => {
    try {
      const l = frame.contentWindow?.location;
      if (!l) return;
      const inner = l.pathname + l.search + l.hash;
      if (inner !== window.location.pathname + window.location.search + window.location.hash) window.history.replaceState(null, '', inner);
    } catch {}
  }, 400);
}
