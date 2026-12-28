"use strict";
/* Piston. Tüm veriler, oturumdaki kullanıcının yetkilerine göre sunucudan gelir. */
const $ = (q, root = document) => root.querySelector(q),
  $$ = (q, root = document) => [...root.querySelectorAll(q)];
const shell = $("#shell"),
  modal = $("#modal");
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const ic = (n, size = 18) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${ICONS[n] || ""}</svg>`;
const text = (s, max) => esc(s && s.length > max ? s.slice(0, max) + "…" : s);
const fmt = (n) => Number(n ?? 0).toLocaleString("tr-TR", { maximumFractionDigits: 2 });
const tl = (n) => fmt(n) + " ₺",
  km = (n) => fmt(n) + " km";
const day = (t, year = false) =>
  t
    ? new Date(t).toLocaleDateString("tr-TR", {
        day: "numeric",
        month: "short",
        year: year ? "numeric" : undefined,
      })
    : "—";
const hour = (t) => (t ? t.slice(11, 16) : "");
const moment = (t) => (t ? day(t) + " · " + hour(t) : "Belirlenmedi");
const lower = (s) =>
  String(s ?? "")
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[ıİ]/g, "i")
    .replace(/[^a-z0-9]/g, "");
const match = (items, q) => !q || items.some((v) => lower(v).includes(lower(q)));
const initials = (s) =>
  esc(
    (s || "")
      .split(" ")
      .map((x) => x[0])
      .slice(0, 2)
      .join("")
      .toLocaleUpperCase("tr-TR"),
  );
const carName = (a) => esc(a.marka + " " + a.model);
const pretty = (p) => String(p).replace(/^(\d{2})([A-Z]+)(\d+)$/, "$1 $2 $3");
const plate = (p) => `<span class="plate">${esc(pretty(p))}</span>`;
const number = (i) => "İE-" + String(i).padStart(4, "0");
const tag = (t, c = "gray", dot = false) => `<span class="tag ${c}">${dot ? "<i></i>" : ""}${esc(t)}</span>`;
const statuses = {
  TASLAK: ["Taslak", "gray"],
  ONAY: ["Onay bekliyor", "amber"],
  ISLEM: ["İşlemde", "blue"],
  HAZIR: ["Teslime hazır", "green"],
  KAPALI: ["Teslim edildi", "green"],
  IPTAL: ["İptal", "red"],
  PLAN: ["Planlandı", "blue"],
  TALEP: ["Talep", "amber"],
  KABUL: ["Kabul edildi", "green"],
};
const status = (s) => tag(...statuses[s], true);
const roleNames = { admin: "Yönetici", usta: "Servis ustası", musteri: "Müşteri" };
const brand = `<div class="brand"><img alt="" src="mark.svg">Piston</div>`;
const avatar = (s, color = "") => `<span class="avatar ${color}">${initials(s)}</span>`;
const btn = (action, label, icon = "", kind = "", title = "") =>
  `<button type="button" data-act="${esc(action)}" class="btn ${kind} ${!label ? "square" : ""}" ${title ? `title="${esc(title)}" aria-label="${esc(title)}"` : ""}>${icon ? ic(icon) : ""}${label}</button>`;
const small = (a, label, i = "") => btn(a, label, i, "small");
const link = (a, l, i = "") => btn(a, l, i, "link");
const tool = (a, i, title) => btn(a, "", i, "ghost", title);
const submit = (s, i = "") => `<button class="btn primary" type="submit">${i ? ic(i) : ""}${s}</button>`;
const empty = (s, i = "Inbox", action = "") =>
  `<div class="empty">${ic(i, 28)}<span>${esc(s)}</span>${action}</div>`;
const alertBox = (s, type = "warn") =>
  `<div class="callout ${type}">${ic(type === "warn" ? "CircleAlert" : "Info")}<div>${s}</div></div>`;
const field = (title, html, c = "") => `<label class="field ${c}"><span>${title}</span>${html}</label>`;
const input = (name, title, value = "", attrs = "", type = "text", c = "") =>
  field(title, `<input type="${type}" name="${name}" value="${esc(value)}" ${attrs}>`, c);
const area = (name, title, v = "", attrs = 'required maxlength="450"') =>
  field(title, `<textarea name="${name}" rows="3" ${attrs}>${esc(v)}</textarea>`, "wide");
const option = (v, t, s) =>
  `<option value="${esc(v)}" ${String(v) === String(s) ? "selected" : ""}>${esc(t)}</option>`;
const select = (name, title, items, value = "", attrs = "required", c = "") =>
  field(
    title,
    `<select name="${name}" ${attrs}>${items.map(([v, t]) => option(v, t, value)).join("")}</select>`,
    c,
  );
const price = (n, t, v = 0) => input(n, t, v, 'required min="0" max="999999999" step="0.01"', "number");
const pair = (s) => `<div class="fields">${s}</div>`;
const failArea = '<div class="failure" role="alert" hidden></div>';
const row = (label, value) => `<div class="kv"><span>${label}</span><b>${value}</b></div>`;
const panel = (t, body, more = "", cls = "") =>
  `<section class="panel ${cls}"><div class="panelhead"><h2>${t}</h2>${more}</div>${body}</section>`;
const heading = (title, note = "", actions = "") =>
  `<div class="heading"><div><h1>${title}</h1>${note ? `<p>${note}</p>` : ""}</div><div class="actions">${actions}</div></div>`;
const table = (head, rows, cls = "") =>
  `<div class="scroll"><table class="${cls}"><thead><tr>${head.map((v) => `<th>${v}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;
const tr = (cells, action = "", cls = "") =>
  `<tr class="${cls}" ${action ? `tabindex="0" data-act="${action}"` : ""}>${cells.map((v) => `<td>${v}</td>`).join("")}</tr>`;
const stack = (a, b) => `<div class="stack"><b>${a}</b><small>${b || ""}</small></div>`;
const titleRow = (s, count) => s + ` <span class="count">${count}</span>`;
let me = {},
  D = {},
  admin = false,
  tech = false,
  customer = false,
  route = "home",
  filter = "",
  query = "",
  sub = "",
  detail = null,
  report = null,
  people = [],
  profile = null;
let modalFn,
  toastTimer,
  stamp = 0,
  loading = false,
  mem = {},
  reportDates = {},
  previous = "home";
const find = (list, id) => D[list].find((r) => r.id == id);
function toast(msg, error = false) {
  const t = $("#toast");
  t.innerHTML = ic(error ? "CircleAlert" : "CircleCheck") + esc(msg);
  t.className = error ? "visible error" : "visible";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.className = ""), 4200);
}
function fail(el, e) {
  const n = $(".failure", el);
  if (!n || !el.isConnected) {
    toast(e.message, true);
    return;
  }
  n.hidden = false;
  n.textContent = e.message;
  n.scrollIntoView({ block: "nearest" });
}
async function api(op, data = {}) {
  let r;
  try {
    r = await fetch("/api", {
      method: "POST",
      headers: { "X-Piston": "1" },
      body: new URLSearchParams({
        ...data,
        op,
        ...(me.id && op !== "durum" && op !== "giris" ? { oturum: me.id } : {}),
      }),
    });
  } catch {
    throw Error("Sunucuya ulaşılamadı. Piston terminalinin açık olduğunu kontrol edin.");
  }
  const s = await r.json();
  if (!r.ok) {
    if (r.status === 401) {
      modal.close();
      me = { demo: me.demo };
      D = {};
      loginScreen();
    }
    throw Error(s.hata || "İşlem tamamlanamadı.");
  }
  return s;
}
function loginScreen() {
  admin = tech = customer = false;
  detail = report = profile = null;
  people = [];
  mem = {};
  route = "home";
  filter = query = sub = "";
  reportDates = {};
  stamp++;
  const first = me.ilk;
  const demos = [
    ["admin", "Yönetici", "ShieldCheck"],
    ["usta", "Usta", "Wrench"],
    ["musteri", "Müşteri", "CarFront"],
  ];
  shell.innerHTML = `<main class="auth"><div class="loginSide">${brand}<div class="loginInner">
 <div class="overline">${me.demo ? "DEMO ORTAMI" : "İŞLETME PANELİ"}</div>
 <h1>${first ? "İşletmenizi kurun" : "Oturum açın"}</h1>
 <p>${first ? "İlk yönetici hesabınızı oluşturun." : "Servis hesabınızla devam edin."}</p>
 <form id="login">${first ? input("isletme", "Servis adı", "", 'required maxlength="100"') + input("ad", "Ad soyad", "", 'required maxlength="90"') : ""}
 ${input("kullanici", "Kullanıcı adı", "", 'required autocomplete="username" maxlength="40" placeholder="Kullanıcı adınız"')}
 ${passwordField("parola", first ? "Şifre · en az 10 karakter" : "Şifre", first)}
 ${failArea}${submit(first ? "Hesabı oluştur" : "Giriş yap", "ArrowRight")}</form>
 ${me.demo ? `<div class="testLogin"><h3>Demo hesabıyla giriş</h3><div>${demos.map(([id, n, i]) => btn("demo:" + id, n, i)).join("")}</div></div>` : ""}
 </div><div class="authFoot">${ic("LockKeyhole", 15)} ${location.protocol === "https:" ? "Güvenli servis ağı" : "Yerel bağlantı"} &nbsp;·&nbsp; ${me.demo ? "Örnek veriler" : "İşletme verileri"}</div></div>
 <div class="photo"><div><div class="photoline"></div><h2>Servis yönetimi</h2><p>Araç kabul · Bakım takibi · Teslimat</p></div></div></main>`;
  $("#login").onsubmit = (e) => {
    e.preventDefault();
    signin(Object.fromEntries(new FormData(e.target)));
  };
}
function passwordField(n, t, first = true) {
  return field(
    t,
    `<div class="password"><input type="password" name="${n}" required maxlength="128" ${first ? 'minlength="10"' : ""} autocomplete="${first ? "new-password" : "current-password"}" placeholder="••••••••">${tool("reveal", "Eye", "Şifreyi göster veya gizle")}</div>`,
  );
}
async function signin(values) {
  const el = $("#login");
  if (!el || el.dataset.busy) return;
  el.dataset.busy = "1";
  $$("button", shell).forEach((b) => (b.disabled = true));
  try {
    if (me.ilk) await api("ilk", values);
    me = await api("giris", values);
    await launch();
  } catch (e) {
    fail(el, e);
  } finally {
    delete el.dataset.busy;
    $$("button", shell).forEach((b) => (b.disabled = false));
  }
}
async function launch() {
  admin = me.rol === "admin";
  tech = me.rol === "usta";
  customer = me.rol === "musteri";
  if (!me.rol) return loginScreen();
  await refresh();
}
function resetFilter() {
  query = "";
  filter = "";
  sub = "";
}
async function refresh() {
  const serial = ++stamp;
  const state = await api("liste");
  if (stamp !== serial) return;
  D = state;
  if (route === "detail") {
    if (!find("emir", sub)) {
      route = customer ? "home" : "jobs";
      resetFilter();
    } else detail = await api("detay", { id: sub });
  }
  if (route === "reports") {
    if (!reportDates.bas)
      reportDates = { bas: Number(D.bugun.slice(0, 4)) - 1 + D.bugun.slice(4), son: D.bugun };
    report = await api("rapor", reportDates);
  }
  if (route === "settings" && admin) people = await api("hesaplar");
  if (route === "car") profile = await api("gecmis", { id: sub });
  if (stamp === serial) render();
}
async function go(where, id = "", f = "") {
  if (where === "detail" && route !== "detail") previous = route;
  if (where !== "detail" || sub != id) mem = {};
  modal.close();
  route = where;
  filter = f;
  query = "";
  sub = id;
  if (["detail", "reports", "settings", "car"].includes(where)) await refresh();
  else render();
  window.scrollTo(0, 0);
}
const active = (e) => !e.kapanis;
const opened = () => D.emir.filter(active);
const waiting = () => D.randevu.filter((b) => b.durum === "TALEP");
const lowStock = () => D.parca.filter((p) => p.stok <= p.esik).sort((a, b) => a.stok - b.stok);
const owing = () => D.emir.filter((e) => e.bakiye > 0);
const issues = () => D.ihtiyac.length + waiting().length + lowStock().length;
function render() {
  const nav = (id, icon, t, c = 0) =>
    `<button class="nav ${route === id || (id === "jobs" && route === "detail") || (id === "cars" && route === "car") ? "active" : ""}" data-act="go:${id}">${ic(icon, 19)}<span>${t}</span>${c ? `<span class="badge">${c}</span>` : ""}</button>`;
  const group = (t) => `<div class="navLabel">${t}</div>`;
  shell.innerHTML = `<div class="layout"><div class="shade" data-act="menu"></div><aside>
 ${brand}<nav>${group(customer ? "HESABIM" : "SERVİS")}
 ${nav("home", "LayoutDashboard", customer ? "Araçlarım" : tech ? "İş panom" : "Genel bakış")}
 ${nav("jobs", "ClipboardList", customer ? "Servis kayıtlarım" : "İş emirleri", opened().length)}
 ${!tech ? nav("calendar", "CalendarDays", customer ? "Randevularım" : "Randevular", admin ? waiting().length : 0) : ""}
 ${!customer ? group("KAYITLAR") + nav("cars", "CarFront", "Araçlar") + (admin ? nav("clients", "Users", "Müşteriler") : "") + nav("stock", "Package", "Parça ve stok", D.ihtiyac.length) : ""}
 ${admin ? group("YÖNETİM") + nav("payments", "Wallet", "Tahsilatlar") + nav("reports", "ChartNoAxesCombined", "Raporlar") : ""}
 </nav><div class="asideBottom">${nav("settings", "Settings", admin ? "Ayarlar" : "Hesabım")}
 <div class="user">${avatar(me.ad)}${stack(esc(me.ad), roleNames[me.rol])}${tool("logout", "LogOut", "Çıkış yap")}</div></div></aside>
 <div class="workspace"><header><div class="leftHead">${btn("menu", "", "Menu", "ghost hamburger", "Menüyü aç")}<div class="branch">${ic("Store", 17)} <b>${esc(D.isletme.ad)}</b> ${me.demo ? '<span class="demo">Demo</span>' : ""}</div></div>
 <button class="global" data-act="search">${ic("Search", 17)}<span>${customer ? "Araç veya kayıt ara…" : admin ? "Plaka, müşteri, iş emri ara…" : "Plaka, parça, iş emri ara…"}</span><kbd>Ctrl K</kbd></button>
 <div class="headActions">${tool("refresh", "RefreshCw", "Verileri yenile")}${admin ? `<button class="btn ghost square bell" title="Bildirimler" aria-label="Bildirimler" data-act="alerts">${ic("Bell", 20)}${issues() ? "<i></i>" : ""}</button>` : ""}</div>
 </header><main class="main" id="view"></main></div></div>`;
  renderPage();
}
function renderPage() {
  const renderers = {
    home: customer ? myHome : dashboard,
    jobs: jobsPage,
    cars: carsPage,
    clients: clientsPage,
    stock: stockPage,
    calendar: calendarPage,
    payments: paymentsPage,
    reports: reportsPage,
    settings: settingsPage,
    detail: jobPage,
    car: vehiclePage,
  };
  $("#view").innerHTML = renderers[route]();
  if (route === "detail") wireDetail();
}
const searchBar = (placeholder) =>
  `<div class="search">${ic("Search", 17)}<input type="search" data-query value="${esc(query)}" placeholder="${placeholder}" aria-label="${placeholder}"></div>`;
const tabs = (items) =>
  `<div class="tabs">${items.map(([k, t, n]) => `<button class="${filter === k ? "selected" : ""}" data-act="filter:${k}">${t}${n == null ? "" : `<span>${n}</span>`}</button>`).join("")}</div>`;
const newJob = () => btn("accept", "Araç kabul", "Plus", "primary");
const today = () =>
  new Date(D.bugun + "T12:00").toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    weekday: "long",
  });
const metric = (t, n, i, c, a) =>
  `<button class="metric" data-act="${a}"><span class="tint ${c}">${ic(i, 22)}</span><div><span>${t}</span><strong>${n}</strong></div>${ic("ArrowUpRight", 16)}</button>`;
const byTime = (a, b) => (a.teslim || "z").localeCompare(b.teslim || "z");
function dashboard() {
  const all = opened(),
    by = (t) => all.filter((e) => e.durum === t),
    bs = D.randevu.filter((b) => b.zaman.startsWith(D.bugun) && ["TALEP", "PLAN"].includes(b.durum));
  const metrics =
    metric("Açık iş emri", all.length, "ClipboardList", "blue", "go:jobs:aktif") +
    metric("Onay bekliyor", by("ONAY").length, "Clock3", "amber", "go:jobs:ONAY") +
    metric("İşlemde", by("ISLEM").length, "Wrench", "violet", "go:jobs:ISLEM") +
    metric("Teslime hazır", by("HAZIR").length, "CircleCheck", "green", "go:jobs:HAZIR");
  const entries = filter ? by(filter) : all;
  const tab = tabs([
    ["", "Tümü", all.length],
    ["TASLAK", "Taslak", by("TASLAK").length],
    ["ONAY", "Onay", by("ONAY").length],
    ["ISLEM", "İşlemde", by("ISLEM").length],
    ["HAZIR", "Hazır", by("HAZIR").length],
  ]);
  const jobs = panel(
    tech ? "Bana atanan işler" : "Aktif iş emirleri",
    tab + jobTable(entries.sort(byTime).slice(0, 8), true),
    link("go:jobs:aktif", "Tümünü gör", "ArrowRight"),
    "jobsPanel",
  );
  let right = "";
  if (admin) {
    right = panel(
      "Bugünkü randevular",
      bs.length
        ? `<div class="agenda">${bs
            .slice(0, 5)
            .map(
              (b) =>
                `<button data-act="booking:${b.id}"><time>${hour(b.zaman)}</time><span class="timeline ${b.durum === "TALEP" ? "pending" : ""}"></span>${stack(carName(b), esc(b.talep))}${ic("ChevronRight", 15)}</button>`,
            )
            .join("")}</div>`
        : empty("Bugün randevu yok.", "CalendarDays", link("appointment", "Randevu ekle")),
      tool("go:calendar", "ArrowUpRight", "Tüm randevular"),
    );
  } else {
    right = panel(
      "İşleme alınacaklar",
      by("TASLAK").length
        ? by("TASLAK")
            .map((e) => quick("job:" + e.id, "ClipboardPen", pretty(e.plaka), e.talep))
            .join("")
        : empty("Bekleyen taslak yok.", "Check"),
    );
  }
  const critical = lowStock(),
    needed = D.ihtiyac;
  right += needed.length
    ? requestPanel()
    : panel(
        titleRow("Kritik stok", critical.length),
        critical.length
          ? critical
              .slice(0, 4)
              .map(
                (p) =>
                  `<button class="miniRow" data-act="${admin ? "move" : "history"}:${p.id}">${stack(esc(p.ad), esc(p.kod))}${stockTag(p)}${ic(admin ? "Plus" : "ChevronRight", 16)}</button>`,
              )
              .join("")
          : empty("Stoklar eşik üzerinde.", "PackageCheck"),
        tool("go:stock:az", "ArrowUpRight", "Stoklara git"),
      );
  return (
    heading(
      tech ? "İş panom" : "Servis panosu",
      today(),
      admin ? newJob() : btn("go:stock", "Stok kontrolü", "PackageSearch"),
    ) +
    `<div class="metrics">${metrics}</div><div class="dashgrid"><div>${jobs}</div><div class="sidegrid">${right}</div></div>`
  );
}
function quick(action, icon, title, subtitle, color = "blue") {
  return `<button class="quick" data-act="${action}"><span class="tint ${color}">${ic(icon)}</span>${stack(esc(title), esc(subtitle))}${ic("ChevronRight", 16)}</button>`;
}
function jobTable(list, compact = false) {
  if (!list.length)
    return empty(
      "Bu görünümde iş emri yok.",
      "ClipboardList",
      admin && !filter ? link("accept", "Araç kabul et") : "",
    );
  const head = [
    "Araç",
    "İş emri",
    ...(!tech && !customer ? ["Usta"] : []),
    "Durum",
    compact ? "Teslim" : tech ? "Tarih" : "Tutar",
    "",
  ];
  return table(
    head,
    list
      .map((e) =>
        tr(
          [
            stack(plate(e.plaka), carName(e)),
            stack(text(e.talep, compact ? 26 : 44), number(e.id)),
            ...(!tech && !customer
              ? [
                  `<span class="person" title="${esc(e.usta)}">${avatar(e.usta, e.usta_id % 2 ? "purple" : "")}<span>${esc(e.usta.split(" ")[0])}</span></span>`,
                ]
              : []),
            status(e.durum),
            compact
              ? e.teslim
                ? stack(hour(e.teslim), e.teslim.startsWith(D.bugun) ? "Bugün" : day(e.teslim))
                : "—"
              : tech
                ? day(e.acilis)
                : stack(tl(e.toplam), day(e.kapanis || e.acilis)),
            ic("ChevronRight", 16),
          ],
          "job:" + e.id,
        ),
      )
      .join(""),
    "jobTable" + (compact ? " compact" : ""),
  );
}
function jobsPage() {
  const all = D.emir,
    sel = all.filter(
      (e) =>
        (!filter ||
          (filter === "aktif" && active(e)) ||
          (filter === "arsiv" && !active(e)) ||
          filter === e.durum) &&
        match([e.plaka, e.musteri, e.marka, e.model, e.talep, e.usta, number(e.id)], query),
    );
  return (
    heading(
      customer ? "Servis kayıtlarım" : "İş emirleri",
      tech
        ? "Size atanan işler ve tamamladığınız bakımlar"
        : customer
          ? "Onaylarınız, yapılan işlemler ve servis fişleriniz"
          : "Araç kabulünden teslimata kadar tüm işler",
      admin ? newJob() : "",
    ) +
    `<section class="panel"><div class="toolbar">${searchBar("Plaka veya iş emri ara")}${select("durum", "", [["", "Tüm durumlar"], ["aktif", "Açık işler"], ...["TASLAK", "ONAY", "ISLEM", "HAZIR", "KAPALI", "IPTAL"].filter((s) => !customer || s !== "TASLAK").map((s) => [s, statuses[s][0]])], filter, 'data-status aria-label="Durum"')}</div>${jobTable(sel)}</section>`
  );
}
function score(a) {
  const n = a.puan;
  return n == null ? tag("Veri yok") : tag(n + " / 100", n === 0 ? "red" : n <= 20 ? "amber" : "green", true);
}
function stockTag(p) {
  return tag(
    p.stok === 0 ? "Tükendi" : fmt(p.stok) + " adet",
    p.stok === 0 ? "red" : p.stok <= p.esik ? "amber" : "green",
  );
}
function listPanel(search, body, extra = "") {
  return `<section class="panel"><div class="toolbar">${searchBar(search)}${extra}</div>${body}</section>`;
}
function clientsPage() {
  const clients = D.musteri.filter((m) => match([m.ad, m.tel, m.kullanici], query));
  return (
    heading(
      "Müşteriler",
      "İletişim bilgileri, bağlı araçlar ve panel erişimi",
      btn("client", "Müşteri ekle", "UserRoundPlus", "primary"),
    ) +
    listPanel(
      "İsim veya telefon ara",
      clients.length
        ? table(
            ["Ad soyad", "Telefon", "Araç", "Panel hesabı", ""],
            clients
              .map((m) =>
                tr(
                  [
                    `<div class="person">${avatar(m.ad)}<b>${esc(m.ad)}</b></div>`,
                    esc(m.tel),
                    D.arac
                      .filter((a) => a.sahibi === m.id)
                      .map((a) => plate(a.plaka))
                      .join(" ") || "—",
                    m.hesap
                      ? tag(m.kullanici, m.aktif ? "green" : "gray")
                      : small("account:" + m.id, "Hesap aç"),
                    `<div class="actions">${tool("client:" + m.id, "Pencil", "Müşteriyi düzenle")}${tool("remove:musteri:" + m.id, "Trash2", "Müşteriyi sil")}</div>`,
                  ],
                  "person:" + m.id,
                ),
              )
              .join(""),
          )
        : empty("Müşteri bulunamadı.", "Users"),
    )
  );
}
function carsPage() {
  const cars = D.arac.filter(
    (a) =>
      (!filter || (filter === "risk" && a.puan != null && a.puan <= 20)) &&
      match([a.marka, a.model, a.plaka, a.musteri, a.tel], query),
  );
  return (
    heading(
      "Araçlar",
      tech ? "Size atanmış araçlar ve bakım geçmişleri" : "Kilometre, bakım planı ve araç geçmişi",
      admin ? btn("carEdit", "Araç ekle", "Plus", "primary") : "",
    ) +
    listPanel(
      "Plaka, model veya müşteri ara",
      cars.length
        ? table(
            ["Plaka", "Marka ve model", "Müşteri", "Kilometre", "Sağlık puanı", ""],
            cars
              .map((a) =>
                tr(
                  [
                    plate(a.plaka),
                    stack(carName(a), a.yil),
                    esc(a.musteri),
                    km(a.km),
                    score(a),
                    `<div class="actions">${admin ? tool("carEdit:" + a.id, "Pencil", "Kilometre veya araç bilgilerini düzenle") : ""}${tool("car:" + a.id, "ChevronRight", "Araç detayı")}</div>`,
                  ],
                  "car:" + a.id,
                ),
              )
              .join(""),
          )
        : empty("Araç bulunamadı.", "CarFront"),
      tabs([
        ["", "Tümü"],
        ["risk", "Bakım zamanı"],
      ]),
    )
  );
}
const due = (b) =>
  [
    b.kalan_km != null ? km(Math.abs(b.kalan_km)) + (b.kalan_km < 0 ? " geçti" : " kaldı") : "",
    b.kalan_gun != null ? fmt(Math.abs(b.kalan_gun)) + " gün" + (b.kalan_gun < 0 ? " geçti" : " kaldı") : "",
  ]
    .filter(Boolean)
    .join(" · ");
function healthPanel(a) {
  const parts = D.bakim.filter((b) => b.arac_id === a.id);
  const data = parts
    .map(
      (
        b,
      ) => `<div class="life"><div class="spread"><b>${esc(b.parca_ad)}</b>${b.oran >= 1 ? tag("Süre doldu", "red") : b.oran >= 0.8 ? tag("Yaklaşıyor", "amber") : tag("Normal", "green")}</div>
 <div class="bar"><i class="${b.oran >= 1 ? "danger" : b.oran >= 0.8 ? "warning" : ""}" style="width:${Math.min(100, Math.round(100 * b.oran))}%"></i></div>
 <div class="spread muted"><span>${due(b)}</span><span>%${Math.floor(b.oran * 100)} kullanıldı</span></div></div>`,
    )
    .join("");
  return panel(
    "Bakım takibi",
    parts.length
      ? data +
          `<p class="pad muted">En çok kullanılmış parçanın kalan ömrü puanı belirler. Süre ve kilometreden önce dolan esas alınır. Puan yalnızca kayıtlı bakımları kapsar.</p>`
      : empty("Ömür bilgisi olan bir bakım tamamlandığında puan hesaplanır.", "Gauge"),
    score(a),
  );
}
function vehiclePage() {
  const a = find("arac", sub);
  if (!a) return empty("Araç bulunamadı.");
  const e = opened().find((r) => r.arac_id === a.id);
  return (
    link("go:" + (customer ? "home" : "cars"), "Araçlar", "ArrowLeft") +
    heading(
      plate(a.plaka) + " " + carName(a),
      [a.yil, km(a.km), esc(a.musteri)].filter(Boolean).join(" · "),
      (admin
        ? btn("carEdit:" + a.id, "Düzenle", "Pencil") + tool("remove:arac:" + a.id, "Trash2", "Aracı sil")
        : "") +
        (e
          ? btn("job:" + e.id, "Açık iş emri", "ClipboardList", "primary")
          : admin
            ? btn("accept:" + a.id, "Araç kabul", "Plus", "primary")
            : customer
              ? btn("appointment:" + a.id, "Randevu iste", "CalendarPlus", "primary")
              : ""),
    ) +
    `<div class="twocol"><div>${healthPanel(a)}</div>${panel("Bakım geçmişi", profile.length ? profile.map((h) => `<div class="record"><div class="spread"><strong>${day(h.kapanis, true)}</strong>${tag(km(h.km))}</div><h3>${esc(h.talep)}</h3><p>${esc(h.sonuc)}</p><p class="muted">${esc(h.parcalar)}</p>${find("emir", h.id) ? link("job:" + h.id, tech ? "İş emrini aç" : "Servis fişini gör", "ArrowRight") : ""}</div>`).join("") : empty("Tamamlanmış bakım yok.", "History"))}</div>`
  );
}
function myHome() {
  const jobs = opened(),
    debt = owing(),
    book = D.randevu.filter((r) => ["TALEP", "PLAN"].includes(r.durum));
  const vehicles = D.arac
    .map((a) => {
      const b = D.bakim.find((b) => b.arac_id === a.id);
      return `<section class="panel mycar"><div class="spread"><span class="tint blue">${ic("CarFront", 24)}</span>${plate(a.plaka)}</div><h2>${carName(a)}</h2><p>${[a.yil, km(a.km)].filter(Boolean).join(" · ")}</p>
   ${row("Bakım sağlık puanı", score(a))}
   ${b ? `<div class="due"><b>${esc(b.parca_ad)}</b>${esc(due(b))}</div>` : ""}
   ${link("car:" + a.id, "Bakım detayları", "ArrowRight")}</section>`;
    })
    .join("");
  return (
    heading(
      "Araçlarım",
      "Merhaba " + esc(me.ad.split(" ")[0]) + ", servis ve bakım durumunuzu buradan takip edebilirsiniz.",
      btn("appointment", "Randevu iste", "CalendarPlus", "primary"),
    ) +
    (jobs.length
      ? `<div class="flow">${jobs.map((e) => `<section class="offer"><div>${status(e.durum)}<h2>${carName(e)} · ${esc(pretty(e.plaka))}</h2><p>${esc(e.talep)} · ${tl(e.toplam)}</p></div>${btn("job:" + e.id, e.durum === "ONAY" ? "Teklifi incele" : "Servis durumunu gör", "ArrowRight", "primary")}</section>`).join("")}</div>`
      : "") +
    `<div class="twocol"><div class="flow">${vehicles || empty("Hesabınıza henüz bir araç tanımlanmamış.", "CarFront")}</div><div class="flow">
 ${panel("Randevularım", book.length ? book.map((b) => quick("booking:" + b.id, "CalendarClock", moment(b.zaman) + " · " + pretty(b.plaka), statuses[b.durum][0] + " · " + b.talep)).join("") : empty("Yaklaşan randevu yok.", "CalendarDays"), link("go:calendar", "Tümü"))}
 ${debt.length ? panel("Kalan ödemeler", debt.map((e) => quick("job:" + e.id, "Wallet", pretty(e.plaka), tl(e.bakiye), "amber")).join("")) : ""}
 ${panel("Servis iletişim", `<div class="pad">${stack(esc(D.isletme.ad), esc(D.isletme.tel))}<p class="muted">${esc(D.isletme.adres)}</p></div>`)}</div></div>`
  );
}
function requestPanel() {
  return panel(
    titleRow("Parça talepleri", D.ihtiyac.length),
    D.ihtiyac
      .map(
        (
          n,
        ) => `<div class="miniRow">${stack(esc(n.ad) + " · " + n.adet + " adet", pretty(n.plaka) + " · Stok " + n.stok)}
 ${admin && n.stok < n.adet ? small("move:" + n.parca_id, "Stok gir", "Plus") : ""}${small("job:" + n.emir_id, "İş emri", "ArrowRight")}</div>`,
      )
      .join(""),
  );
}
function stockPage() {
  const parts = D.parca.filter(
    (p) =>
      match([p.kod, p.ad], query) &&
      (!filter || (filter === "az" && p.stok <= p.esik) || (filter === "yok" && p.stok === 0)),
  );
  return (
    heading(
      "Parça ve stok",
      admin
        ? "Kullanılabilir stok, fiyatlar ve bakım aralıkları"
        : "Parça bulunabilirliği ve ilettiğiniz stok talepleri",
      admin ? btn("part", "Parça ekle", "Plus", "primary") : "",
    ) +
    `<div class="flow">${D.ihtiyac.length ? requestPanel() : ""}${listPanel(
      "Parça adı veya stok kodu ara",
      parts.length
        ? table(
            ["Parça", "Stok", "Eşik", "Birim fiyat", "Bakım aralığı", ""],
            parts
              .map((p) =>
                tr(
                  [
                    stack(esc(p.ad), esc(p.kod)),
                    stockTag(p),
                    p.esik,
                    tl(p.fiyat),
                    [p.omur_km && km(p.omur_km), p.gun && fmt(p.gun) + " gün"].filter(Boolean).join(" / ") ||
                      "Takipsiz",
                    `<div class="actions">${admin ? small("move:" + p.id, "Stok", "Plus") + tool("part:" + p.id, "Pencil", "Parçayı düzenle") : ""}${tool("history:" + p.id, "History", "Stok hareketleri")}</div>`,
                  ],
                  "history:" + p.id,
                ),
              )
              .join(""),
          )
        : empty("Parça bulunamadı.", "Package"),
      tabs([
        ["", "Tümü"],
        ["az", "Kritik", lowStock().length],
        ["yok", "Tükendi"],
      ]),
    )}</div>`
  );
}
function calendarPage() {
  const all = D.randevu.filter((b) => match([b.musteri, b.plaka, b.talep, b.zaman], query));
  const show = all.filter((b) =>
    filter === "arsiv"
      ? ["IPTAL", "KABUL"].includes(b.durum)
      : filter === "TALEP"
        ? b.durum === "TALEP"
        : ["PLAN", "TALEP"].includes(b.durum),
  );
  return (
    heading(
      customer ? "Randevularım" : "Randevular",
      customer
        ? "Servisiniz saati onayladığında durum güncellenir."
        : "Randevu taleplerini onaylayın veya doğrudan araç kabul edin.",
      btn("appointment", customer ? "Randevu iste" : "Randevu ekle", "CalendarPlus", "primary"),
    ) +
    listPanel(
      "Plaka veya talep ara",
      show.length
        ? table(
            ["Tarih ve saat", "Araç", ...(admin ? ["Müşteri"] : []), "Talep", "Durum", ""],
            show
              .map((b) =>
                tr(
                  [
                    stack(day(b.zaman, true), hour(b.zaman)),
                    stack(plate(b.plaka), carName(b)),
                    ...(admin ? [stack(esc(b.musteri), esc(b.tel))] : []),
                    text(b.talep, 42),
                    status(b.durum),
                    ic("ChevronRight"),
                  ],
                  "booking:" + b.id,
                ),
              )
              .join(""),
          )
        : empty("Bu görünümde randevu yok.", "CalendarDays"),
      tabs([
        ["", "Aktif"],
        ["TALEP", "Onay bekliyor", waiting().length],
        ["arsiv", "Arşiv"],
      ]),
    )
  );
}
function paymentsPage() {
  const all = D.emir.filter(
    (e) =>
      e.durum === "KAPALI" &&
      (filter === "hepsi" || e.bakiye > 0) &&
      match([e.musteri, e.plaka, number(e.id)], query),
  );
  return (
    heading(
      "Tahsilatlar",
      "Açık bakiye · " + tl(owing().reduce((a, e) => a + Math.round(e.bakiye * 100), 0) / 100),
    ) +
    listPanel(
      "Plaka, müşteri veya fiş ara",
      all.length
        ? table(
            ["Servis fişi", "Araç", "Müşteri", "Tutar", "Ödenen", "Kalan", ""],
            all
              .map((e) =>
                tr(
                  [
                    stack(number(e.id), day(e.kapanis, true)),
                    plate(e.plaka),
                    esc(e.musteri),
                    tl(e.toplam),
                    tl(e.odenen),
                    tag(tl(e.bakiye), e.bakiye ? "amber" : "green"),
                    small("job:" + e.id, e.bakiye ? "Tahsil et" : "Fiş", "ArrowRight"),
                  ],
                  "job:" + e.id,
                ),
              )
              .join(""),
          )
        : empty("Bu görünümde açık bakiye yok.", "Wallet"),
      tabs([
        ["", "Bakiyesi olanlar"],
        ["hepsi", "Tüm fişler"],
      ]),
    )
  );
}
function reportsPage() {
  const r = report.risk,
    m = report.maliyet;
  return (
    heading(
      "Raporlar",
      "Bakım zamanı yaklaşan araçları bulun ve aynı modelin servis maliyetlerini karşılaştırın.",
    ) +
    `<div class="flow">${panel(
      titleRow("Bakım riski taşıyan parçalar", r.length),
      r.length
        ? table(
            ["Araç", "Müşteri", "Parça", "Bakım durumu", "Sağlık puanı"],
            r
              .map((b) =>
                tr(
                  [
                    stack(plate(b.plaka), carName(b)),
                    stack(esc(b.musteri), esc(b.tel)),
                    esc(b.parca_ad),
                    stack(b.oran >= 1 ? "Süre doldu" : "Yaklaşıyor", due(b)),
                    score(b),
                  ],
                  "car:" + b.id,
                ),
              )
              .join(""),
          )
        : empty("Eşiği aşan bakım kaydı yok.", "Check"),
      tag("Kullanım ≥ %80", "amber"),
    )}
 ${panel(
   "Marka ve model bazında maliyet",
   `<form id="period" class="toolbar">${input("bas", "Başlangıç", reportDates.bas, "required", "date")}${input("son", "Bitiş", reportDates.son, "required", "date")}${submit("Uygula", "ListFilter")}</form>
 ${m.length ? table(["Marka ve model", "Plaka", "Ziyaret", "Toplam maliyet", "Model ortalaması", "Fark"], m.map((x) => tr([stack(carName(x), x.sayi + " araç"), plate(x.plaka), x.ziyaret, tl(x.toplam), tl(x.ortalama), x.sayi > 1 ? tag(tl(x.toplam - x.ortalama), x.toplam > x.ortalama ? "amber" : "green") : "—"], "car:" + x.id)).join("")) : empty("Bu tarihlerde teslim edilmiş araç yok.", "ChartColumn")}
 <p class="pad muted">Tutarlar kapalı işlerin parça ve işçilik toplamıdır. Ortalama, seçili dönemde aynı marka ve model için servis gören araç başına hesaplanır.</p>`,
 )}</div>`
  );
}
function settingsPage() {
  return (
    heading(admin ? "Ayarlar" : "Hesabım") +
    `<div class="flow"><div class="twocol">${panel("Hesabım", `<div class="pad">${row("Ad soyad", esc(me.ad))}${row("Kullanıcı adı", esc(me.kullanici))}${row("Yetki", roleNames[me.rol])}${btn("password", "Şifreyi değiştir", "KeyRound")}</div>`)}
 ${panel("Servis bilgileri", `<div class="pad">${stack(esc(D.isletme.ad), esc(D.isletme.tel))}<p>${esc(D.isletme.adres)}</p>${admin ? small("business", "Düzenle", "Pencil") : ""}</div>`)}</div>
 ${admin ? panel("Ekip", table(["Ad soyad", "Kullanıcı adı", "Rol", "Durum", ""], people.map((h) => tr([esc(h.ad), esc(h.kullanici), roleNames[h.rol], tag(h.aktif ? "Aktif" : "Kapalı", h.aktif ? "green" : "gray"), h.id !== me.id ? accountActions(h) : "Siz"])).join("")), small("account", "Personel ekle", "UserPlus")) : ""}</div>`
  );
}
function accountActions(h) {
  return `<div class="actions">${small("reset:" + h.id, "Yeni şifre", "KeyRound")}${small("toggle:" + h.id, h.aktif ? "Kapat" : "Etkinleştir")}</div>`;
}
function jobPage() {
  const { e, satir, olay, odeme, fis } = detail;
  const draft = e.durum === "TASLAK",
    offer = e.durum === "ONAY",
    working = e.durum === "ISLEM",
    ready = e.durum === "HAZIR",
    closed = e.durum === "KAPALI",
    dead = e.durum === "IPTAL";
  const reqs = D.ihtiyac.filter((r) => r.emir_id === e.id);
  const notice = e.erken
    ? alertBox(
        "En az bir parça beklenen ömrünün %50’sinden önce yeniden değişiyor. Önceki servis fişini ve garanti koşullarını kontrol edin.",
      )
    : "";
  let actions = "",
    flow = "";
  if (draft) actions = btn("quote", "Onaya sun", "Send", "primary");
  if (offer) {
    if (admin || customer)
      actions += btn("approve", admin ? "Onayı kaydet" : "Teklifi onayla", "Check", "primary");
    actions += btn("revise", customer ? "Değişiklik iste" : "Taslağa al", "Pencil");
  }
  if (working)
    actions =
      btn("finish", "İşi tamamla", "CheckCheck", "primary") +
      (admin ? small("revise", "Yeniden teklif ver") : "");
  if (ready)
    actions =
      (admin ? btn("deliver", "Teslim ve tahsilat", "HandCoins", "primary") : "") +
      small("backwork", "İşleme geri al");
  if (customer) actions = offer ? actions : "";
  if (closed && !tech)
    actions =
      (admin && e.bakiye > 0 ? btn("pay", "Ödeme al", "Wallet", "primary") : "") +
      btn("print", "Fiş yazdır", "Printer");
  if (!dead && !closed) {
    let stages = customer
      ? ["ONAY", "ISLEM", "HAZIR", "KAPALI"]
      : ["TASLAK", "ONAY", "ISLEM", "HAZIR", "KAPALI"];
    flow = `<div class="steps">${stages.map((s, i) => `<span class="${i < stages.indexOf(e.durum) ? "past" : i === stages.indexOf(e.durum) ? "now" : ""}"><b>${i < stages.indexOf(e.durum) ? ic("Check", 14) : i + 1}</b>${statuses[s][0]}</span>`).join("")}</div>`;
  }
  const instructions = draft
    ? reqs.length
      ? "Açık stok talebini sonuçlandırın."
      : !e.isler
        ? "Yapılacak işi ve işçiliği girin, ardından parçaları ekleyin."
        : "Teklifi kontrol edip müşteri onayına sunun."
    : offer
      ? customer
        ? "İşlem başlamadan önce kalemleri ve tutarı kontrol edin."
        : admin
          ? "Müşteri panelinden onay verebilir. Telefonla veya serviste alınan onayı burada kaydedin."
          : "Müşteri onayı bekleniyor."
      : working
        ? customer
          ? "Aracınız üzerinde çalışılıyor."
          : "İş bitince yaptığınız işlemleri not edin."
        : ready
          ? customer
            ? "Aracınız teslim alınmaya hazır."
            : tech
              ? "Teslim işlemini yönetici tamamlayacak."
              : "Teslim sırasında tam veya kısmi ödeme alabilirsiniz."
          : closed
            ? "Servis kaydı kapatıldı."
            : "İş iptal edildi. Ayrılan parçalar stoğa iade edildi.";
  const lines = satir.length
    ? table(
        ["Parça", "Adet", "Birim", "Tutar", ...(draft ? [""] : [])],
        satir
          .map((k) =>
            tr([
              stack(esc(k.parca_ad), esc(k.kod) + (k.erken ? " " + tag("Erken değişim", "amber") : "")),
              k.adet,
              tl(k.birim),
              "<b>" + tl(k.birim * k.adet) + "</b>",
              ...(draft
                ? [
                    `<div class="actions">${tool("count:" + k.parca_id, "Pencil", "Adet değiştir")}${tool("drop:" + k.parca_id, "Trash2", "Parçayı çıkar")}</div>`,
                  ]
                : []),
            ]),
          )
          .join(""),
      )
    : `<p class="pad muted">Bu iş emrine parça eklenmedi.</p>`;
  const add = draft
    ? `<div id="lineBox"><form id="lineForm"><div class="lineFields">${input("parca", "Parça adı veya kodu", mem.name ?? "", 'id="pick" autocomplete="off" placeholder="Parça ara…" required')}${input("adet", "Adet", mem.qty ?? 1, 'required min="1" max="100000"', "number")}${submit("Ekle", "Plus")}</div>
 <div id="suggest" hidden></div><div id="available"></div>${failArea}</form></div>`
    : "";
  const needs = reqs
    .map(
      (n) =>
        `<div class="miniRow">${stack(esc(n.ad) + " · " + n.adet + " adet", n.stok >= n.adet ? "Stok tamamlandı" : "Stok bekleniyor")}${n.stok >= n.adet ? small("pickRequest:" + n.parca_id, "Ekle") : admin ? small("move:" + n.parca_id, "Stok gir") : ""}${tool("withdraw:" + n.parca_id, "X", "Talebi kaldır")}</div>`,
    )
    .join("");
  const summary = panel(
    dead ? "İptal edilen teklif" : closed ? "Servis fişi" : "Teklif özeti",
    `<div class="pad totals">
 ${row("Parça toplamı", tl(e.parca_toplam))}${row("İşçilik", tl(e.iscilik))}<div class="total">${row("Genel toplam", tl(e.toplam))}</div>
 ${closed && !tech ? row("Ödenen", tl(e.odenen)) + row("Kalan", tag(tl(e.bakiye), e.bakiye ? "amber" : "green")) : ""}
 <p class="muted">${instructions}</p><div class="flow tight">${actions}</div></div>`,
  );
  const data = panel(
    "Araç ve kabul",
    `<div class="pad info">${row("Müşteri", esc(e.musteri))}${row("Telefon", esc(e.tel))}${row("Usta", esc(e.usta))}${row("Kabul km", km(e.km))}${row("Açılış", moment(e.acilis))}${row(active(e) ? "Planlanan teslim" : "Kapanış", moment(e.kapanis || e.teslim))}
 ${e.onay ? row("Onay", esc(e.onay)) : ""}${link("car:" + e.arac_id, "Bakım geçmişi", "History")}</div>`,
    admin && active(e) ? tool("assign", "Pencil", "Usta veya teslim planı değiştir") : "",
  );
  const decisions = {
    BEKLIYOR: "Yanıt bekliyor",
    REVIZE: "Revize edildi",
    IPTAL: "İptal edildi",
    ONAY: "Onaylandı",
  };
  const archive = detail.teklifler.length
    ? panel(
        "Teklif geçmişi",
        detail.teklifler
          .map(
            (
              q,
              i,
            ) => `<details class="revision"><summary>Teklif ${detail.teklifler.length - i} · ${tl(q.toplam)} · ${decisions[q.karar]}</summary>
 <p>${esc(q.isler)}</p><p>${esc(q.parcalar || "")} · İşçilik ${tl(q.iscilik)}</p>
 <p class="muted">Sunum ${moment(q.sunum)}${q.karar_zamani ? " · Yanıt " + moment(q.karar_zamani) : ""} ${esc(q.kaynak || "")}</p></details>`,
          )
          .join(""),
      )
    : "";
  const log = olay.length
    ? panel(
        "İşlem geçmişi",
        `<div class="timelineLog">${olay.map((o) => stack(esc(o.aciklama), esc(o.yapan_ad) + " · " + moment(o.zaman))).join("")}</div>`,
      )
    : "";
  const payment = odeme.length
    ? panel(
        "Ödemeler",
        odeme
          .map(
            (o) =>
              `<div class="miniRow">${stack(tender[o.yontem], moment(o.zaman))}<b>${tl(o.miktar)}</b></div>`,
          )
          .join(""),
      )
    : "";
  return (
    link(
      previous === "home" ? "go:home" : "go:jobs",
      previous === "home" ? (customer ? "Araçlarım" : "Panoya dön") : "İş emirleri",
      "ArrowLeft",
    ) +
    heading(
      plate(e.plaka) + " " + carName(e),
      number(e.id) + " &nbsp; " + status(e.durum),
      draft
        ? btn("editJob", "Teklifi düzenle", "Pencil", "primary")
        : closed && !tech
          ? btn("print", "Servis fişi", "Printer")
          : "",
    ) +
    flow +
    `<div class="jobgrid"><div class="flow">${notice}
 ${panel("Servis bilgileri", `<div class="pad prose">${stack("Müşteri talebi", esc(e.talep))}${stack("Yapılacak işler", esc(e.isler) || "Henüz girilmedi.")}${e.sonuc ? stack("Yapılan işlemler", esc(e.sonuc)) : ""}</div>`, draft ? link("editJob", "İşçilik gir", "Pencil") : "")}
 ${panel(titleRow("Parçalar", satir.length), add + needs + lines)}${payment}${archive}${log}
 ${admin && (draft || offer) ? `<div class="actions">${btn("cancelJob", "İş emrini iptal et", "Ban", "dangerLink")}${draft && !satir.length && !e.randevu_id && !detail.teklifler.length ? btn("deleteJob", "Taslağı sil", "Trash2", "ghost") : ""}</div>` : ""}</div><div class="flow summary">${summary}${data}</div></div>`
  );
}
const tender = { NAKIT: "Nakit", KART: "Kart", EFT: "Havale / EFT" };
const labelPart = (p) => p.kod + " · " + p.ad;
function wireDetail() {
  const f = $("#lineForm");
  if (!f) return;
  const pk = $("#pick"),
    qty = f.elements.adet,
    menu = $("#suggest");
  function current() {
    return D.parca.find(
      (p) => labelPart(p) === pk.value || lower(p.kod) === lower(pk.value) || lower(p.ad) === lower(pk.value),
    );
  }
  function update() {
    const p = current();
    mem = { name: pk.value, qty: qty.value };
    const hint = $("#available");
    if (!p) {
      hint.innerHTML = "";
      return;
    }
    const shortage = Number(qty.value) > p.stok;
    hint.innerHTML = `<div class="availability ${shortage ? "short" : ""}">${stockTag(p)}<span>${tl(p.fiyat)} / adet</span>
   ${shortage ? `<strong>${fmt(Number(qty.value) - p.stok)} adet eksik</strong>${admin ? small("move:" + p.id, "Stok girişi", "Plus") : small("request:" + p.id, "Stok iste", "Send")}` : ""}</div>`;
  }
  function options() {
    const list = D.parca.filter((p) => match([p.kod, p.ad, labelPart(p)], pk.value)).slice(0, 30);
    menu.hidden = false;
    menu.innerHTML = list.length
      ? list
          .map(
            (p) =>
              `<button type="button" data-part="${p.id}">${stack(esc(p.ad), esc(p.kod) + " · " + tl(p.fiyat))}${stockTag(p)}</button>`,
          )
          .join("")
      : `<div class="pad muted">Eşleşen parça yok. ${admin ? link("part", "Yeni parça kartı aç") : ""}</div>`;
  }
  function choose(id) {
    pk.value = labelPart(find("parca", id));
    menu.hidden = true;
    update();
    qty.focus();
    qty.select();
  }
  pk.onfocus = () => {
    pk.select();
    options();
  };
  pk.oninput = () => {
    options();
    update();
    $(".failure", f).hidden = true;
  };
  pk.onkeydown = (ev) => {
    if (ev.key === "Escape") {
      menu.hidden = true;
      return;
    }
    const top = $("[data-part]", menu);
    if (ev.key === "Enter" && !menu.hidden && top) {
      ev.preventDefault();
      choose(current()?.id || top.dataset.part);
    }
  };
  menu.onclick = (ev) => {
    let b = ev.target.closest("[data-part]");
    if (b) choose(b.dataset.part);
  };
  pk.onblur = () =>
    setTimeout(() => {
      if (!menu.contains(document.activeElement)) menu.hidden = true;
    }, 180);
  qty.oninput = () => {
    update();
    $(".failure", f).hidden = true;
  };
  f.onsubmit = async (ev) => {
    ev.preventDefault();
    const p = current();
    if (!p) return fail(f, Error("Listeden bir parça seçin."));
    menu.hidden = true;
    await locked(f, async () => {
      try {
        await jobAct("ekle", { parca_id: p.id, adet: qty.value }, "Parça eklendi.");
      } catch (err) {
        if (err.message.includes("Stok yetersiz")) {
          try {
            D = await api("liste");
            update();
          } catch {}
        }
        throw err;
      }
    });
  };
  update();
}
function printReceipt() {
  const { e, satir, odeme, fis } = detail;
  $("#print").innerHTML =
    `<div class="spread"><h1>${esc(fis.servis)}</h1><b>Servis fişi · ${number(e.id)}</b></div><p>${esc(fis.iletisim)}</p>
 <hr><h2>${esc(fis.arac_bilgi)} · ${km(e.km)}</h2><p>${esc(fis.musteri_ad)} · ${esc(fis.tel)} · ${day(fis.tarih, true)}</p>
 <h3>Servis talebi</h3><p>${esc(e.talep)}</p><h3>Yapılan işlemler</h3><p>${esc(e.sonuc)}</p>
 ${table(["Kalem", "Adet", "Birim fiyat", "Toplam"], satir.map((k) => tr([esc(k.parca_ad), k.adet, tl(k.birim), tl(k.birim * k.adet)])).join("") + tr(["İşçilik", 1, tl(e.iscilik), tl(e.iscilik)]))}
 ${row("Genel toplam", tl(fis.tutar))}${odeme.map((o) => row(tender[o.yontem] + " · " + day(o.zaman, true), tl(o.miktar))).join("")}
 ${row("Kalan bakiye", tl(e.bakiye))}<hr><p>Servis bilgilendirme fişidir. Mali belge yerine geçmez.</p>`;
  window.print();
  $("#print").replaceChildren();
}
function dialog(title, body, save = "", fn = null, wide = false, danger = false) {
  modalFn = fn;
  modal.className = wide ? "large" : "";
  modal.innerHTML = `<div class="panelhead"><h2>${title}</h2>${tool("close", "X", "Kapat")}</div><form id="popup"><div class="dialogBody">${body}${failArea}</div>${save ? `<div class="dialogFoot">${btn("close", "Vazgeç")}<button class="btn ${danger ? "destructive" : "primary"}" type="submit">${save}</button></div>` : ""}</form>`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  const focus = $('input:not([type="hidden"]),textarea,select', modal);
  if (focus && innerWidth > 700) focus.focus();
  $("#popup").onsubmit = (ev) => {
    ev.preventDefault();
    const f = ev.target;
    if (modalFn) locked(f, () => modalFn(Object.fromEntries(new FormData(f))));
  };
}
async function locked(el, fn) {
  if (el.dataset.locked) return;
  el.dataset.locked = "1";
  const buttons = $$('button[type="submit"]', el);
  buttons.forEach((b) => (b.disabled = true));
  const err = $(".failure", el);
  if (err) err.hidden = true;
  try {
    await fn();
  } catch (e) {
    fail(el, e);
  } finally {
    buttons.forEach((b) => (b.disabled = false));
    delete el.dataset.locked;
  }
}
async function change(op, values, message, after) {
  const res = await api(op, values);
  modal.close();
  if (message) toast(message);
  try {
    if (after) await after(res);
    else await refresh();
  } catch (e) {
    toast("Kayıt başarılı. Ekranı yenileyin. " + e.message, true);
  }
}
async function jobAct(eylem, v = {}, msg = "Kaydedildi.") {
  const e = detail.e;
  return change("islem", { id: e.id, surum: e.surum, eylem, ...v }, msg, async () => {
    if (["ekle", "iste"].includes(eylem)) mem = {};
    if (eylem === "sil") {
      route = "jobs";
      resetFilter();
      return refresh();
    }
    await refresh();
  });
}
const actForm = (title, body, button, act, msg, danger = false) =>
  dialog(title, body, button, (d) => jobAct(act, d, msg), false, danger);
const clientInputs = (m) =>
  input("ad", "Ad soyad", m.ad, 'required minlength="2" maxlength="90"') +
  input("tel", "Telefon", m.tel, 'required placeholder="05XX XXX XX XX" maxlength="22"', "tel");
const carInputs = (a) =>
  input("plaka", "Plaka", a.plaka, 'required maxlength="14" placeholder="06 ABC 123"') +
  input("yil", "Model yılı · isteğe bağlı", a.yil, 'min="1900" max="2100"', "number") +
  input("marka", "Marka", a.marka, 'required maxlength="45"') +
  input("model", "Model", a.model, 'required maxlength="60"');
const mileageInput = (v) => input("km", "Kilometre", v, 'required min="0" max="9999999"', "number");
const mechanics = (id) =>
  select("usta_id", "Sorumlu usta", [[0, "Usta seçin"], ...D.usta.map((h) => [h.id, h.ad])], id);
const delivery = (t) =>
  input("teslim", "Planlanan teslim · isteğe bağlı", t?.slice(0, 16), "", "datetime-local");
const plateItems = () =>
  D.arac.map((a) => [a.id, pretty(a.plaka) + " · " + a.marka + " " + a.model + " / " + a.musteri]);
function linkControl() {
  const f = $("#popup"),
    owner = f.elements.sahibi,
    aid = f.elements.arac_id;
  function visible(selector, on) {
    const box = $(selector, f);
    if (!box) return;
    box.hidden = !on;
    $$("input,select,textarea", box).forEach((i) => (i.disabled = !on));
  }
  function sync(changed) {
    const isNew = !aid || aid.value === "0";
    visible("#newCar", isNew);
    visible("#newOwner", isNew && owner.value === "0");
    if (aid && changed) {
      const car = find("arac", aid.value);
      f.elements.km.value = car?.km ?? "";
      $("#last").textContent = car ? "Son kilometre · " + km(car.km) : "";
    }
  }
  owner.onchange = () => sync(false);
  if (aid) aid.onchange = () => sync(true);
  sync(true);
}
function ownerBox() {
  return (
    select(
      "sahibi",
      "Araç sahibi",
      [[0, "+ Yeni müşteri"], ...D.musteri.map((m) => [m.id, m.ad + " · " + m.tel])],
      "0",
    ) + `<div id="newOwner">${pair(clientInputs({}))}</div>`
  );
}
function accept(id = "", reservation) {
  if (!D.usta.length)
    return dialog(
      "Önce usta ekleyin",
      alertBox("Araç kabulü için en az bir aktif usta hesabı gerekli.", "info") +
        btn("account", "Personel ekle", "UserPlus", "primary"),
    );
  const cars = plateItems().filter(([n]) => !opened().some((e) => e.arac_id === n));
  if (id && !cars.some(([n]) => n == id))
    return dialog(
      "Açık iş emri var",
      alertBox("Bu araç için zaten bir iş emri açık.") +
        btn("job:" + opened().find((e) => e.arac_id == id)?.id, "İşi görüntüle"),
    );
  dialog(
    "Araç kabul",
    (!reservation && cars.length > 4
      ? input("bul", "Hızlı bul", "", 'placeholder="Plaka veya müşteri yazın…" autocomplete="off"')
      : "") +
      select(
        "arac_id",
        "Kayıtlı araç",
        reservation ? cars.filter(([i]) => i == id) : [[0, "+ Yeni araç"], ...cars],
        id || cars[0]?.[0] || 0,
      ) +
      `<div id="newCar">${ownerBox()}${pair(carInputs({}))}</div><small id="last"></small>` +
      pair(mileageInput("") + mechanics(D.usta.length === 1 ? D.usta[0].id : 0)) +
      delivery() +
      area("talep", "Müşteri talebi", reservation?.talep),
    "İş emri aç",
    (d) =>
      change("kabul", { ...d, randevu_id: reservation?.id || "" }, "Araç kabul edildi.", (r) =>
        go("detail", r.id),
      ),
    true,
  );
  linkControl();
  const form = $("#popup").elements;
  if (form.bul)
    form.bul.oninput = () => {
      const matches = cars.filter(([, t]) => match([t], form.bul.value));
      form.arac_id.innerHTML =
        option(0, "+ Yeni araç", matches[0]?.[0] ?? 0) +
        matches.map(([k, t]) => option(k, t, matches[0]?.[0])).join("");
      form.arac_id.onchange();
    };
}
function cardDialog(kind, id) {
  const edit = !!id,
    v = find(kind, id) || {};
  let title, body;
  if (kind === "musteri") {
    title = edit ? "Müşteriyi düzenle" : "Yeni müşteri";
    body = clientInputs(v);
  }
  if (kind === "arac") {
    title = edit ? "Araç bilgilerini düzenle" : "Yeni araç";
    body =
      (edit
        ? alertBox("Kayıtlı araç sahibi · " + esc(v.musteri) + ". Kilometre geri alınamaz.", "info")
        : ownerBox()) +
      pair(carInputs(v)) +
      mileageInput(v.km);
  }
  if (kind === "parca") {
    title = edit ? "Parçayı düzenle" : "Yeni parça";
    body =
      pair(
        input("kod", "Stok kodu", v.kod, 'required maxlength="40"') +
          input("ad", "Parça adı", v.ad, 'required maxlength="90"') +
          price("fiyat", "Birim satış fiyatı (₺)", v.fiyat) +
          input("esik", "Kritik stok eşiği", v.esik ?? 3, 'required min="0" max="1000000"', "number"),
      ) +
      (edit ? "" : input("stok", "Açılış stoku", 0, 'required min="0" max="1000000"', "number")) +
      '<h3>Bakım aralığı</h3><p class="muted">Ömrü takip edilmeyen sarf malzemeleri için iki alanı da boş bırakın.</p>' +
      pair(
        input("omur_km", "Kilometre", v.omur_km, 'min="1" max="1000000"', "number") +
          input("gun", "Gün", v.gun, 'min="1" max="36500"', "number"),
      ) +
      (edit ? btn("remove:parca:" + id, "Parça kartını sil", "Trash2", "dangerLink") : "");
  }
  dialog(
    title,
    body,
    "Kaydet",
    (d) =>
      change(kind, { ...d, id: id || "", surum: v.surum || "" }, "Kayıt kaydedildi.", async (r) => {
        await refresh();
        if (route === "detail" && kind === "parca") {
          mem.name = labelPart(find("parca", r.id));
          renderPage();
        }
      }),
    kind !== "musteri",
  );
  if (kind === "arac" && !edit) linkControl();
}
function stockDialog(id) {
  const p = find("parca", id);
  dialog(
    "Stok hareketi",
    `<div class="spread">${stack(esc(p.ad), esc(p.kod))}${stockTag(p)}</div>` +
      pair(
        select("yon", "İşlem", [
          ["arti", "Stok girişi"],
          ["eksi", "Stok çıkışı"],
        ]) + input("adet", "Adet", 1, 'min="1" max="1000000" required', "number"),
      ) +
      input("neden", "Açıklama", "Mal kabulü", 'required maxlength="200"'),
    "Stoku güncelle",
    (d) => change("stok", { ...d, id, surum: p.surum }, "Stok güncellendi."),
  );
  $("#popup").elements.yon.onchange = (e) =>
    ($("#popup").elements.neden.value = e.target.value === "eksi" ? "Sayım düzeltmesi" : "Mal kabulü");
}
async function stockHistory(id) {
  const p = find("parca", id),
    moves = await api("hareket", { id });
  dialog(
    "Stok hareketleri",
    `<div class="spread">${stack(esc(p.ad), esc(p.kod))}${stockTag(p)}</div>` +
      (admin
        ? `<div class="actions">${small("part:" + id, "Düzenle", "Pencil")}${small("move:" + id, "Stok hareketi", "Plus")}</div>`
        : "") +
      (moves.length
        ? table(
            ["Tarih", "Açıklama", "Değişim", "Kalan"],
            moves
              .map((s) =>
                tr(
                  [
                    stack(day(s.zaman, true), hour(s.zaman)),
                    stack(
                      esc(s.neden),
                      esc(s.yapan_ad || "Sistem") + (s.emir_id ? " · " + number(s.emir_id) : ""),
                    ),
                    tag((s.fark > 0 ? "+" : "") + s.fark, s.fark > 0 ? "green" : "amber"),
                    s.kalan,
                  ],
                  s.emir_id && find("emir", s.emir_id) ? "job:" + s.emir_id : "",
                ),
              )
              .join(""),
          )
        : empty("Henüz stok hareketi yok.")),
    "",
    null,
    true,
  );
}
function personDialog(id) {
  const m = find("musteri", id),
    cars = D.arac.filter((a) => a.sahibi == id);
  dialog(
    "Müşteri bilgileri",
    `<div class="spread">${stack(esc(m.ad), esc(m.tel))}${small("client:" + id, "Düzenle", "Pencil")}</div><h3>Panel erişimi</h3>` +
      (m.hesap
        ? row(esc(m.kullanici), tag(m.aktif ? "Aktif" : "Kapalı", m.aktif ? "green" : "gray")) +
          accountActions({ id: m.hesap, aktif: m.aktif })
        : small("account:" + id, "Müşteri hesabı aç", "UserPlus")) +
      "<h3>Araçları</h3>" +
      (cars.map((a) => quick("car:" + a.id, "CarFront", pretty(a.plaka), a.marka + " " + a.model)).join("") ||
        '<p class="muted">Bağlı araç yok.</p>'),
  );
}
function accountDialog(id) {
  dialog(
    id ? "Müşteri paneli aç" : "Personel ekle",
    (id
      ? alertBox(
          esc(find("musteri", id).ad) + " yalnızca kendi araçlarını ve servis kayıtlarını görür.",
          "info",
        )
      : input("ad", "Ad soyad", "", 'required maxlength="90"') +
        select("rol", "Yetki", [
          ["usta", "Servis ustası"],
          ["admin", "Yönetici"],
        ])) +
      input("kullanici", "Kullanıcı adı", "", 'required minlength="3" maxlength="40" autocomplete="off"') +
      passwordField("parola", "Başlangıç şifresi · en az 10 karakter"),
    "Hesap oluştur",
    (d) => change("hesap", id ? { ...d, kisi: id, rol: "musteri" } : d, "Hesap açıldı."),
  );
}
function appointment(id) {
  if (!D.arac.length)
    return dialog(
      "Kayıtlı araç yok",
      alertBox(admin ? "Önce aracı kaydedin." : "Servis ile iletişime geçerek aracınızı kaydettirin.") +
        (admin ? btn("carEdit", "Araç ekle") : ""),
    );
  const slots = Array.from(
    { length: 22 },
    (_, i) => String(8 + Math.floor(i / 2)).padStart(2, "0") + (i % 2 ? ":30" : ":00"),
  ).map((t) => [t, t]);
  dialog(
    customer ? "Randevu talebi" : "Randevu ekle",
    select("arac_id", "Araç", plateItems(), id) +
      pair(
        input("tarih", "Tarih", D.bugun, `min="${D.bugun}" required`, "date") +
          select("saat", "Saat", slots, "10:00"),
      ) +
      area("talep", "Servis ihtiyacı"),
    customer ? "Talebi gönder" : "Randevuyu kaydet",
    (d) =>
      change(
        "randevu",
        { ...d, zaman: d.tarih + "T" + d.saat },
        customer ? "Talebiniz servise iletildi." : "Randevu kaydedildi.",
      ),
  );
}
function booking(id) {
  const b = find("randevu", id),
    active = ["PLAN", "TALEP"].includes(b.durum);
  dialog(
    "Randevu detayı",
    `<div class="spread">${stack(plate(b.plaka), carName(b))}${status(b.durum)}</div>` +
      row("Tarih", day(b.zaman, true) + " · " + hour(b.zaman)) +
      row(esc(b.musteri), esc(b.tel)) +
      stack("Talep", esc(b.talep)) +
      (b.notu ? stack("İptal nedeni", esc(b.notu)) : "") +
      (active
        ? `<div class="actions">${admin && b.durum === "TALEP" ? btn("confirmBooking:" + id, "Onayla", "Check", "primary") : ""}${admin ? btn("admit:" + id, "Araç kabul", "CarFront") : ""}${btn("cancelBooking:" + id, "İptal et", "Ban", "dangerLink")}</div>`
        : ""),
  );
}
function paymentDialog(deliver) {
  const e = detail.e,
    total = deliver ? e.toplam : e.bakiye;
  dialog(
    deliver ? "Aracı teslim et" : "Tahsilat kaydet",
    row("Plaka", plate(e.plaka)) +
      row(deliver ? "Servis tutarı" : "Kalan bakiye", tl(total)) +
      (deliver
        ? alertBox(
            "Kısmi ödeme için alınan tutarı yazın. Ödeme alınmadıysa 0 girin. Teslimden sonra iş emri kapanır.",
            "info",
          )
        : "") +
      price("miktar", "Alınan ödeme (₺)", total) +
      select("yontem", "Ödeme yöntemi", Object.entries(tender)) +
      '<div id="balance"></div>',
    deliver ? "Teslimi tamamla" : "Ödeme kaydet",
    (d) =>
      jobAct(
        deliver ? "teslim" : "odeme",
        d,
        deliver ? "Araç teslim edildi. Fiş hazır." : "Ödeme kaydedildi.",
      ),
  );
  const inp = $("#popup").elements.miktar;
  inp.max = total;
  if (!deliver) inp.min = "0.01";
  inp.oninput = () => ($("#balance").innerHTML = row("İşlem sonrası bakiye", tl(total - Number(inp.value))));
  inp.oninput();
}
function globalSearch() {
  dialog(
    "Hızlı arama",
    input("arama", "", query, 'autocomplete="off" placeholder="Plaka, isim, iş emri veya parça…"') +
      '<div id="results"></div>',
  );
  const el = $("#popup").elements.arama;
  el.oninput = () => {
    let results = [],
      q = el.value;
    for (const e of D.emir)
      if (match([e.plaka, e.musteri, e.talep, number(e.id)], q))
        results.push(
          quick(
            "job:" + e.id,
            "ClipboardList",
            pretty(e.plaka) + " · " + number(e.id),
            statuses[e.durum][0] + " · " + e.talep,
          ),
        );
    for (const a of D.arac)
      if (match([a.plaka, a.musteri, a.marka, a.model], q))
        results.push(quick("car:" + a.id, "CarFront", pretty(a.plaka), a.marka + " " + a.model, "violet"));
    for (const m of D.musteri)
      if (match([m.ad, m.tel], q)) results.push(quick("person:" + m.id, "UserRound", m.ad, m.tel, "green"));
    for (const p of D.parca)
      if (match([p.kod, p.ad], q))
        results.push(quick("history:" + p.id, "Package", p.ad, p.kod + " · " + p.stok + " adet", "amber"));
    $("#results").innerHTML = results.slice(0, 40).join("") || empty("Sonuç bulunamadı.", "Search");
  };
  el.oninput();
  el.onkeydown = (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      $("#results button")?.click();
    }
  };
}
async function dispatch(key, el) {
  const [a, id, other] = key.split(":"),
    e = detail?.e;
  const r = id && D.randevu?.find((b) => b.id == id);
  switch (a) {
    case "menu":
      return $(".layout").classList.toggle("open");
    case "refresh":
      await refresh();
      return toast("Veriler yenilendi.");
    case "demo":
      return signin({ kullanici: id, parola: "Servis123" });
    case "logout":
      await api("cikis");
      me = await api("durum");
      return loginScreen();
    case "search":
      return globalSearch();
    case "close":
      return modal.close();
    case "reveal": {
      let p = $("input", el.parentElement);
      p.type = p.type === "password" ? "text" : "password";
      el.innerHTML = ic(p.type === "text" ? "EyeOff" : "Eye");
      return;
    }
    case "go":
      return go(id, "", other || "");
    case "job":
      return go("detail", id);
    case "car":
      return go("car", id);
    case "filter":
      filter = id;
      return renderPage();
    case "client":
      return cardDialog("musteri", id);
    case "person":
      return personDialog(id);
    case "carEdit":
      return cardDialog("arac", id);
    case "part":
      return cardDialog("parca", id);
    case "history":
      return stockHistory(id);
    case "move":
      return stockDialog(id);
    case "accept":
      return accept(id);
    case "appointment":
      return appointment(id);
    case "booking":
      return booking(id);
    case "admit":
      return accept(r.arac_id, r);
    case "confirmBooking":
      return dialog("Randevuyu onayla", row(pretty(r.plaka), moment(r.zaman)), "Onayla", () =>
        change("randevu", { id, surum: r.surum, eylem: "onay" }, "Randevu onaylandı."),
      );
    case "cancelBooking":
      return dialog(
        "Randevuyu iptal et",
        area("notu", "İptal nedeni", "", 'required maxlength="250"'),
        "İptal et",
        (d) => change("randevu", { id, surum: r.surum, eylem: "iptal", ...d }, "Randevu iptal edildi."),
        false,
        true,
      );
    case "alerts":
      return dialog(
        "Bildirimler",
        waiting()
          .map((b) =>
            quick("booking:" + b.id, "CalendarClock", "Randevu talebi · " + pretty(b.plaka), moment(b.zaman)),
          )
          .join("") +
          D.ihtiyac
            .map((n) =>
              quick(
                "job:" + n.emir_id,
                "PackagePlus",
                n.ad + " · " + n.adet + " adet talep",
                pretty(n.plaka),
              ),
            )
            .join("") +
          lowStock()
            .map((p) => quick("move:" + p.id, "Package", p.ad, "Kritik stok · " + p.stok + " adet", "amber"))
            .join("") || empty("Bekleyen bildirim yok."),
      );
    case "account":
      return accountDialog(id);
    case "reset":
      return dialog(
        "Yeni şifre belirle",
        passwordField("parola", "Yeni şifre · en az 10 karakter"),
        "Şifreyi değiştir",
        (d) => change("yetki", { id, ...d, eylem: "sifre" }, "Şifre yenilendi."),
      );
    case "toggle":
      return dialog(
        "Erişimi değiştir",
        alertBox("Kapalı hesapların uygulamaya erişimi durur. Kayıt geçmişi korunur.", "info"),
        "Durumu değiştir",
        () => change("yetki", { id, eylem: "degistir" }, "Hesap durumu güncellendi."),
      );
    case "business":
      return dialog(
        "Servis bilgileri",
        input("ad", "Servis adı", D.isletme.ad, 'required maxlength="100"') +
          input("tel", "Telefon", D.isletme.tel, 'maxlength="30"') +
          area("adres", "Adres", D.isletme.adres, 'maxlength="220"'),
        "Kaydet",
        (d) => change("isletme", d, "İşletme bilgileri kaydedildi."),
      );
    case "password":
      return dialog(
        "Şifre değiştir",
        passwordField("eski", "Mevcut şifre", false) +
          passwordField("parola", "Yeni şifre · en az 10 karakter"),
        "Değiştir",
        async (d) => {
          await api("sifre", d);
          modal.close();
          me = await api("durum");
          loginScreen();
          toast("Şifreniz değişti. Yeniden giriş yapın.");
        },
      );
    case "remove": {
      const v = find(id, other);
      return dialog(
        "Kaydı sil",
        alertBox(
          "<b>" +
            esc(v.plaka || v.ad) +
            "</b> kaydını silmek istiyor musunuz? Bağlı hareketi olan kayıtlar korunur.",
        ),
        "Kaydı sil",
        () =>
          change("sil", { id: other, tablo: id, surum: v.surum }, "Kayıt silindi.", async () => {
            if (route === "car") return go("cars");
            await refresh();
          }),
        false,
        true,
      );
    }
    case "editJob":
      return dialog(
        "Teklifi düzenle",
        (admin
          ? area("talep", "Müşteri talebi", e.talep) + pair(mechanics(e.usta_id) + delivery(e.teslim))
          : "") +
          area("isler", "Yapılacak işler", e.isler, 'required maxlength="800"') +
          price("iscilik", "Toplam işçilik (₺)", e.iscilik),
        "Teklifi kaydet",
        (d) => jobAct("duzenle", d, "Teklif kaydedildi."),
        true,
      );
    case "assign":
      return actForm(
        "Servis planı",
        mechanics(e.usta_id) + delivery(e.teslim),
        "Planı kaydet",
        "ata",
        "Plan güncellendi.",
      );
    case "request": {
      const n = $("#lineForm").elements.adet.value;
      return dialog(
        "Stok talebi",
        row("Parça", esc(find("parca", id).ad)) +
          input("adet", "Gereken toplam adet", n, 'min="1" max="100000" required', "number"),
        "Yöneticiye ilet",
        (d) => jobAct("iste", { ...d, parca_id: id }, "Stok talebi iletildi."),
      );
    }
    case "withdraw":
      return dialog(
        "Talebi kaldır",
        alertBox("Bu parça için bekleyen stok talebi kaldırılacak."),
        "Kaldır",
        () => jobAct("vazgec", { parca_id: id }, "Talep kaldırıldı."),
      );
    case "pickRequest": {
      const req = D.ihtiyac.find((b) => b.parca_id == id && b.emir_id === e.id);
      mem = { name: labelPart(find("parca", id)), qty: req.adet };
      renderPage();
      return $("#lineForm").requestSubmit();
    }
    case "count": {
      const k = detail.satir.find((k) => k.parca_id == id);
      return dialog(
        "Parça adedini değiştir",
        stack(esc(k.parca_ad), esc(k.kod)) +
          input("adet", "Yeni adet", k.adet, 'required min="1" max="100000"', "number"),
        "Kaydet",
        (d) => jobAct("adet", { ...d, parca_id: id }, "Adet güncellendi."),
      );
    }
    case "drop":
      return dialog(
        "Parçayı çıkar",
        alertBox(esc(find("parca", id).ad) + " için ayrılan stok geri verilecek.", "info"),
        "Çıkar",
        () => jobAct("cikar", { parca_id: id }, "Parça stoğa döndü."),
        false,
        true,
      );
    case "quote":
      return actForm(
        "Müşteri onayına sun",
        row("Teklif toplamı", tl(e.toplam)) +
          alertBox(
            "Teklif onay aşamasında kilitlenir. Değişiklik için tekrar taslağa alabilirsiniz.",
            "info",
          ),
        "Onaya sun",
        "teklif",
        "Teklif onaya sunuldu.",
      );
    case "approve":
      return actForm(
        "Teklifi onayla",
        row("Onaylanan toplam", tl(e.toplam)) +
          (admin
            ? select("kanal", "Onay kanalı", [
                ["Telefon", "Telefon"],
                ["Serviste", "Serviste"],
              ]) + input("neden", "Onay veren kişi ve not", "", 'required maxlength="200"')
            : alertBox("Onayınızla birlikte servis işlemleri başlayacak.", "info")),
        "Onayla",
        "onay",
        "İşleme alındı.",
      );
    case "revise":
      return actForm(
        "Teklifi yenile",
        alertBox(
          "Teklif tekrar taslağa döner. Mevcut parçalar ayrılmış kalır ve müşteriye yeni teklif sunulur.",
          "info",
        ) + area("neden", "Değişiklik nedeni"),
        "Revizyon iste",
        "revize",
        "Teklif taslağa alındı.",
      );
    case "finish":
      return actForm(
        "İşi tamamla",
        area("sonuc", "Yapılan işlemler ve müşteriye not", e.sonuc, 'required maxlength="800"'),
        "Teslime hazırla",
        "hazir",
        "Araç teslime hazır.",
      );
    case "backwork":
      return actForm(
        "İşleme geri al",
        alertBox("Tamamlama notu silinecek ve iş yeniden açılacak."),
        "İşleme al",
        "geri",
        "İşlem devam ediyor.",
      );
    case "deliver":
      return paymentDialog(true);
    case "pay":
      return paymentDialog(false);
    case "print":
      return printReceipt();
    case "cancelJob":
      return actForm(
        "İş emrini iptal et",
        alertBox("Ayrılan tüm parçalar stoğa iade edilecek. İptal kaydı geçmişte kalacak.") +
          area("neden", "İptal nedeni"),
        "İptali kaydet",
        "iptal",
        "İş iptal edildi.",
        true,
      );
    case "deleteJob":
      return actForm(
        "Taslağı sil",
        alertBox(
          "Boş taslak silinecek. Stok veya randevu geçmişi olan iş emirleri yalnızca iptal edilebilir.",
        ),
        "Taslağı sil",
        "sil",
        "Taslak silindi.",
        true,
      );
  }
}
document.addEventListener("click", async (ev) => {
  const el = ev.target.closest("[data-act]");
  if (!el || el.disabled || el.dataset.working) return;
  if (el.tagName === "TR" && ev.target.closest("button,input,select,form")) return;
  el.dataset.working = "1";
  try {
    await dispatch(el.dataset.act, el);
  } catch (e) {
    if (modal.open) fail(modal, e);
    else toast(e.message, true);
  } finally {
    delete el.dataset.working;
  }
});
document.addEventListener("input", (e) => {
  if (!e.target.hasAttribute("data-query")) return;
  query = e.target.value;
  const pos = e.target.selectionStart;
  renderPage();
  const i = $("[data-query]");
  i.focus();
  i.setSelectionRange(pos, pos);
});
document.addEventListener("change", (e) => {
  if (e.target.hasAttribute("data-status")) {
    filter = e.target.value;
    renderPage();
  }
});
document.addEventListener("submit", async (ev) => {
  if (ev.target.id !== "period") return;
  ev.preventDefault();
  const v = Object.fromEntries(new FormData(ev.target));
  try {
    report = await api("rapor", v);
    reportDates = v;
    renderPage();
  } catch (e) {
    toast(e.message, true);
  }
});
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && me.rol && !modal.open) {
    e.preventDefault();
    globalSearch();
  }
  if (e.target.tagName === "TR" && e.key === "Enter") e.target.click();
  if (e.key === "Escape" && !modal.open) $(".layout")?.classList.remove("open");
});
// Başka ekranlarda tamamlanan işlemleri izler. Form girişini kesmez, oturum süresini uzatmaz.
async function watch() {
  if (
    !me.id ||
    D.sira == null ||
    document.hidden ||
    loading ||
    modal.open ||
    document.activeElement?.matches("input,textarea,select") ||
    $("#popup[data-locked],#lineForm[data-locked]")
  )
    return;
  loading = true;
  try {
    const { sira } = await api("kontrol");
    if (me.id && D.sira !== sira && !modal.open && !document.activeElement?.matches("input,textarea,select"))
      await refresh();
  } catch (e) {
    if (!me.id) toast(e.message, true);
  } finally {
    loading = false;
  }
}
setInterval(watch, 12000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) watch();
});
async function boot() {
  try {
    me = await api("durum");
    await launch();
  } catch (e) {
    shell.innerHTML = empty(e.message, "CircleAlert");
    toast(e.message, true);
  }
}
boot();
