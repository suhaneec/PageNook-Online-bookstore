"""Shared UI: theme CSS, covers, navigation, the 360° hero book."""
from __future__ import annotations

import base64
import hashlib
import html
from functools import lru_cache

import streamlit as st
import streamlit.components.v1 as components

from .db import COVERS

CLOTHS = [("#3a1717", "#e8d5a8"), ("#14261f", "#e8d5a8"), ("#141c2e", "#e8d5a8"), ("#2a1a2e", "#e8d5a8"), ("#1d1b18", "#d9b877"), ("#3b2a17", "#f0dfb6")]

CSS = """
<style>
@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=Inter:wght@300;400;500;600&display=swap');
:root { --obsidian:#0b0b0c; --onyx:#121214; --graphite:#1a1a1d; --ivory:#ede6d6; --parchment:#d9d0bd; --muted:#8f887a; --gold:#c9a45c; --gold-light:#e8d5a8; }
html, body, [data-testid="stAppViewContainer"], .stApp { background: radial-gradient(1200px 600px at 80% -10%, rgba(201,164,92,.07), transparent 60%), var(--obsidian) !important; color: var(--ivory); }
[data-testid="stAppViewContainer"] { font-family: 'Inter', system-ui, sans-serif; }
[data-testid="stAppViewContainer"] h1, [data-testid="stAppViewContainer"] h2, [data-testid="stAppViewContainer"] h3, [data-testid="stAppViewContainer"] h4,
[data-testid="stAppViewContainer"] h1 *, [data-testid="stAppViewContainer"] h2 *, [data-testid="stAppViewContainer"] h3 *, .pn-display, .pn-display * { font-family: 'Cormorant Garamond', Georgia, serif !important; font-weight: 500 !important; letter-spacing: .01em; color: var(--ivory) !important; }
h1 { font-size: 3.2rem !important; line-height: 1.05 !important; }
[data-testid="stHeader"] { background: transparent; }
#MainMenu, footer, [data-testid="stToolbar"], [data-testid="stDecoration"] { visibility: hidden; height: 0; }
.block-container { padding-top: 1.2rem; max-width: 1240px; }
.pn-eyebrow { font-size: .68rem; letter-spacing: .32em; text-transform: uppercase; color: var(--gold); font-weight: 500; }
.pn-muted { color: var(--muted); }
.pn-gold { background: linear-gradient(100deg,#9c7a3c 0%,#e8d5a8 35%,#c9a45c 55%,#f3e6c4 75%,#9c7a3c 100%); background-size: 200% auto;
  -webkit-background-clip: text; background-clip: text; color: transparent; animation: pnshimmer 6s linear infinite; }
h1 .pn-gold, h1 .pn-gold *, .pn-display.pn-gold, .pn-gold .pn-display { color: transparent !important; }
@keyframes pnshimmer { from { background-position: 200% 0 } to { background-position: -200% 0 } }
.pn-logo { font-family: 'Cormorant Garamond', serif; font-size: 1.9rem; font-weight: 600; line-height: 1; }
.pn-hair { height: 1px; background: linear-gradient(90deg, transparent, rgba(201,164,92,.45), transparent); margin: 1.2rem 0; }
.pn-panel { border: 1px solid rgba(255,255,255,.06); background: rgba(18,18,20,.85); border-radius: 3px; padding: 1.2rem 1.4rem; }
.pn-chip { display: inline-block; border: 1px solid rgba(201,164,92,.35); color: var(--gold-light); border-radius: 999px; padding: .2rem .75rem; font-size: .72rem; margin: .15rem .2rem .15rem 0; }
.pn-price { font-family: 'Cormorant Garamond', serif; font-size: 3rem; color: var(--gold-light); line-height: 1; }
.pn-title { font-family: 'Cormorant Garamond', serif; font-size: 1.2rem; line-height: 1.25; color: var(--ivory); margin-top: .4rem; min-height: 3rem; }
.pn-author { color: rgba(217,208,189,.7); font-style: italic; font-size: .88rem; }
.pn-meta { color: var(--muted); font-size: .62rem; letter-spacing: .24em; text-transform: uppercase; margin-top: .5rem; }
.pn-from { color: var(--gold-light); font-size: .9rem; }
.pn-badge { display:inline-block; background: rgba(11,11,12,.85); color: var(--gold); border: 1px solid rgba(201,164,92,.4); font-size: .58rem; letter-spacing: .22em; text-transform: uppercase; padding: .15rem .45rem; }
.pn-wrap { overflow-wrap: anywhere; }
/* Covers: 3D tilt + page lift on hover */
.pn-cover-wrap { perspective: 1000px; }
[data-testid="stImage"] img, .pn-cover { border-radius: 2px; box-shadow: 0 22px 40px -18px rgba(0,0,0,.95); transition: transform .7s cubic-bezier(.22,1,.36,1), box-shadow .7s; transform-origin: left center; }
[data-testid="stImage"]:hover img, .pn-cover:hover { transform: perspective(1100px) rotateY(-18deg) rotateX(3deg) translateY(-4px); box-shadow: 18px 26px 40px -18px rgba(0,0,0,.95), inset 0 0 0 1px rgba(255,255,255,.04); }
.pn-cover { aspect-ratio: 2/3; width: 100%; position: relative; display: flex; flex-direction: column; justify-content: space-between; align-items: center; text-align: center; padding: 12% 10%;
  background-image: repeating-linear-gradient(0deg, rgba(255,255,255,.035) 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, rgba(0,0,0,.12) 0 1px, transparent 1px 3px), radial-gradient(120% 90% at 30% 20%, rgba(255,255,255,.08), transparent 60%); }
.pn-cover::before { content:""; position:absolute; inset:5%; border:1px solid currentColor; opacity:.35; }
.pn-cover .t { font-family: 'Cormorant Garamond', serif; font-weight: 600; font-size: 1.15rem; line-height: 1.2; }
.pn-cover .n { font-size: .85rem; opacity: .9; margin-top: .3rem; }
.pn-cover .s { font-size: .55rem; letter-spacing: .3em; text-transform: uppercase; opacity: .8; }
.pn-cover .a { font-family: 'Cormorant Garamond', serif; font-style: italic; font-size: .8rem; }
/* Buttons & inputs */
.stButton > button, .stFormSubmitButton > button, .stDownloadButton > button { border-radius: 2px !important; border: 1px solid rgba(201,164,92,.4) !important; background: transparent !important; color: var(--gold-light) !important;
  letter-spacing: .1em; text-transform: uppercase; font-size: .68rem !important; font-weight: 600 !important; transition: all .4s; padding-left:.6rem !important; padding-right:.6rem !important; }
.stButton > button p, .stFormSubmitButton > button p { font-size: .68rem !important; white-space: nowrap; overflow: visible; text-overflow: clip; }
.stButton > button div, .stFormSubmitButton > button div { overflow: visible !important; }
.stButton > button:hover, .stFormSubmitButton > button:hover { border-color: var(--gold) !important; background: rgba(201,164,92,.1) !important; }
.stButton > button[kind="primary"], .stFormSubmitButton > button[kind="primary"] { background: linear-gradient(120deg,#b08a45,#e8d5a8 45%,#c9a45c 70%,#9c7a3c) !important; color: #0b0b0c !important; border: none !important;
  box-shadow: 0 10px 30px -12px rgba(201,164,92,.55); }
[data-baseweb="input"], [data-baseweb="select"] > div, [data-baseweb="textarea"], .stNumberInput input { background: rgba(26,26,29,.8) !important; border-radius: 2px !important; }
[data-testid="stMetricValue"] { font-family: 'Cormorant Garamond', serif !important; color: var(--gold-light) !important; }
div[data-testid="stRadio"] label p { font-size: .95rem; }
</style>
"""


def inject_css() -> None:
    st.markdown(CSS, unsafe_allow_html=True)


def go(page: str, **params) -> None:
    st.query_params.clear()
    st.query_params["page"] = page
    for k, v in params.items():
        st.query_params[k] = str(v)
    st.rerun()


def cloth(seed: str) -> tuple[str, str]:
    h = int(hashlib.md5(seed.encode()).hexdigest(), 16)
    return CLOTHS[h % len(CLOTHS)]


def split_title(title: str) -> tuple[str, str | None]:
    if title.endswith(")") and " (" in title:
        main, native = title[:-1].rsplit(" (", 1)
        return main, native
    return title, None


def cover(book, width: int | None = None) -> None:
    """Real cover photo when we have one, otherwise a linen-cloth cover with gold-foil type."""
    c = book["cover"]
    if c and c.startswith("https://"):
        st.image(c, width=width or "stretch")
        return
    if c and (COVERS / c).exists():
        st.image(str(COVERS / c), width=width or "stretch")
        return
    bg, ink = cloth(book["slug"])
    main, native = split_title(book["title"])
    author = book["author"] if "author" in book.keys() else ""
    w = f"width:{width}px;" if width else ""
    st.markdown(
        f'<div class="pn-cover" style="background-color:{bg};color:{ink};{w}">'
        f'<span class="s">PageNook</span><div><div class="t">{html.escape(main)}</div>'
        + (f'<div class="n">{html.escape(native)}</div>' if native else "")
        + f'</div><span class="a">{html.escape(author)}</span></div>',
        unsafe_allow_html=True,
    )


def stars(v: float) -> str:
    full = int(round(v))
    return "★" * full + "☆" * (5 - full)


@lru_cache(maxsize=64)
def _data_uri(filename: str) -> str:
    return "data:image/jpeg;base64," + base64.b64encode((COVERS / filename).read_bytes()).decode()


def hero_book(books: list) -> None:
    """Interactive 360° book (drag to turn, auto-rotates when idle) — pure HTML/CSS/JS in a component."""
    import json

    data = [
        {"title": b["title"], "author": b["author"], "blurb": b["blurb"], "cover": _data_uri(b["cover"]), "cloth": cloth(b["slug"])}
        for b in books if b["cover"] and (COVERS / b["cover"]).exists()
    ]
    if not data:
        return
    components.html(
        """
<!doctype html><html><head><link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;1,400&family=Inter:wght@400;500&display=swap" rel="stylesheet">
<style>
 html,body{margin:0;background:transparent;color:#ede6d6;font-family:Inter,sans-serif;overflow:hidden}
 .stage{position:relative;height:440px;perspective:1400px;cursor:grab;touch-action:none;user-select:none}
 .stage:active{cursor:grabbing}
 .spot{position:absolute;left:50%;top:-40px;width:480px;height:480px;transform:translateX(-50%);border-radius:50%;background:radial-gradient(circle,rgba(232,213,168,.18),transparent 65%)}
 .book{position:absolute;left:50%;top:30px;width:240px;height:360px;margin-left:-120px;transform-style:preserve-3d}
 .f{position:absolute;top:0;left:0;backface-visibility:hidden}
 .front{width:240px;height:360px;transform:translateZ(22px);background-size:cover;background-position:center;border-radius:0 3px 3px 0;box-shadow:inset 6px 0 10px rgba(0,0,0,.45)}
 .front::after{content:"";position:absolute;inset:0;background:linear-gradient(135deg,rgba(255,255,255,.16),transparent 40%,rgba(0,0,0,.3))}
 .back{width:240px;height:360px;transform:rotateY(180deg) translateZ(22px);display:flex;flex-direction:column;justify-content:center;padding:0 30px;box-sizing:border-box;text-align:center;font-family:'Cormorant Garamond',serif;font-style:italic;font-size:14px;line-height:1.5}
 .linen{background-image:repeating-linear-gradient(0deg,rgba(255,255,255,.035) 0 1px,transparent 1px 3px),repeating-linear-gradient(90deg,rgba(0,0,0,.12) 0 1px,transparent 1px 3px)}
 .spine{width:44px;height:360px;left:98px;transform:rotateY(-90deg) translateZ(120px);display:flex;align-items:center;justify-content:center}
 .spine span{writing-mode:vertical-rl;font-family:'Cormorant Garamond',serif;font-weight:600;letter-spacing:.18em;text-transform:uppercase;font-size:12px;white-space:nowrap;overflow:hidden;max-height:300px}
 .edge{width:40px;height:352px;top:4px;left:100px;transform:rotateY(90deg) translateZ(117px);background:repeating-linear-gradient(90deg,#efe6d0 0 1px,#d9ccad 1px 2px,#f4ecd9 2px 3px)}
 .tb{width:234px;height:40px;top:160px;background:repeating-linear-gradient(0deg,#efe6d0 0 1px,#d9ccad 1px 2px,#f4ecd9 2px 3px)}
 .top{transform:rotateX(90deg) translateZ(176px)} .bot{transform:rotateX(-90deg) translateZ(176px)}
 .floor{position:absolute;left:50%;bottom:28px;width:270px;height:22px;margin-left:-135px;border-radius:50%;background:rgba(0,0,0,.85);filter:blur(14px)}
 .hint{text-align:center;font-size:10px;letter-spacing:.3em;text-transform:uppercase;color:#8f887a;margin-top:-14px}
 .thumbs{display:flex;justify-content:center;gap:10px;margin-top:14px}
 .thumbs button{width:36px;height:52px;border:1px solid rgba(255,255,255,.12);background-size:cover;background-position:center;cursor:pointer;opacity:.5;transition:all .4s;border-radius:2px}
 .thumbs button.on{opacity:1;border-color:#c9a45c;transform:scale(1.1)}
 .cap{text-align:center;margin-top:12px} .cap b{font-family:'Cormorant Garamond',serif;font-weight:500;font-size:22px;display:block} .cap i{color:rgba(217,208,189,.7);font-size:13px}
</style></head><body>
<div class="stage" id="stage"><div class="spot"></div>
 <div class="book" id="book">
  <div class="f front" id="front"></div><div class="f back linen" id="back"></div>
  <div class="f spine linen" id="spine"><span id="spineT"></span></div><div class="f edge"></div>
  <div class="f tb top"></div><div class="f tb bot"></div>
 </div><div class="floor"></div></div>
<div class="hint">Drag to turn · 360°</div>
<div class="thumbs" id="thumbs"></div><div class="cap"><b id="capT"></b><i id="capA"></i></div>
<script>
const books = """ + json.dumps(data) + """;
let i=0, ry=-28, rx=-6, vel=0, drag=null, idle=0;
const $=id=>document.getElementById(id);
function show(n){ i=n; const b=books[n]; $('front').style.backgroundImage=`url(${b.cover})`;
 for (const id of ['back','spine']) { $(id).style.background=b.cloth[0]; $(id).style.color=b.cloth[1]; $(id).classList.add('linen'); }
 $('back').textContent='“'+b.blurb+'”'; $('spineT').textContent=b.title.replace(/\\s*\\(.*\\)$/,''); $('capT').textContent=b.title; $('capA').textContent=b.author;
 [...$('thumbs').children].forEach((t,k)=>t.classList.toggle('on',k===n)); }
books.forEach((b,k)=>{ const t=document.createElement('button'); t.style.backgroundImage=`url(${b.cover})`; t.title=b.title; t.onclick=()=>show(k); $('thumbs').appendChild(t); });
show(0);
const st=$('stage');
st.addEventListener('pointerdown',e=>{st.setPointerCapture(e.pointerId); drag={x:e.clientX,y:e.clientY,t:performance.now(),vx:0}; vel=0;});
st.addEventListener('pointermove',e=>{ if(!drag) return; const now=performance.now(), dx=e.clientX-drag.x;
 ry+=dx*.5; rx=Math.max(-22,Math.min(22,rx-(e.clientY-drag.y)*.25)); drag.vx=dx*.5/Math.max(1,now-drag.t); drag.x=e.clientX; drag.y=e.clientY; drag.t=now; });
const end=()=>{ if(drag){vel=drag.vx; drag=null; idle=performance.now(); rx=-6;} };
st.addEventListener('pointerup',end); st.addEventListener('pointercancel',end);
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches; let last=performance.now();
function tick(t){ const dt=t-last; last=t;
 if(!drag){ if(Math.abs(vel)>.01){ ry+=vel*dt; vel*=.94; idle=t; } else if(!reduce && t-idle>1600){ ry+=dt*.018; } }
 $('book').style.transform=`rotateX(${rx}deg) rotateY(${ry}deg)`; requestAnimationFrame(tick); }
requestAnimationFrame(tick);
</script></body></html>
""",
        height=600,
    )


def set_session_cookie(token: str | None) -> None:
    """Persist login across page reloads (best effort; Streamlit has no server-side cookie API)."""
    if token:
        js = f"window.parent.document.cookie = 'pn_session={token}; path=/; max-age={7 * 86400}; SameSite=Lax';"
    else:
        js = "window.parent.document.cookie = 'pn_session=; path=/; max-age=0; SameSite=Lax';"
    components.html(f"<script>{js}</script>", height=0)
