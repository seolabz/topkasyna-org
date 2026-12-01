/* Слив: один файл, байт-в-байт одинаковый во всех репозиториях.
 *
 * Он заменяет шестнадцать разных скриптов, делавших одно дело под разными
 * именами: minify.js, go-gate.js, runtime-core.min.js, go.js, redirect.js,
 * secure-links.js, hash-links.js, clickout.js и прочие. Всё, что у них
 * различалось, вынесено в data/partner_urls.yaml — поэтому код можно держать
 * одинаковым, а поведение репозитория всё равно остаётся своим.
 *
 * ОТКУДА БЕРЁТСЯ АДРЕС
 * window.PARTNER_URLS печатает partials/partner-urls-js.html из
 * data/partner_urls.yaml — единственного склада ссылок репозитория (решение
 * владельца 30.11.2026). Файла нет — значит адрес знает только серверная
 * функция /go, и клик уезжает туда.
 *
 * ПК И ТЕЛЕФОН — ОДИН ПУТЬ, ГЕЙТА УСТРОЙСТВА НЕТ ВОВСЕ.
 * В minify.js проверка устройства оборачивала саму установку обработчика: на
 * компьютере клика не слышал никто, и кнопка не делала ничего. Снято по слову
 * владельца («должен работать и с пк и с телефона»), парно со снятием гейта в
 * functions/go.js. Слушаем только click — он приходит и от касания, и от мыши,
 * и от Enter на ссылке, так что ни touchstart, ни pointerdown не нужны:
 * навигация по нажатию отбирает жест у прокрутки и у долгого тапа.
 */
(function () {
  "use strict";

  function norm(v) {
    return String(v == null ? "" : v).trim().toLowerCase();
  }

  var MAP = (window.PARTNER_URLS && typeof window.PARTNER_URLS === "object")
    ? window.PARTNER_URLS
    : null;
  var SET = (MAP && MAP.settings && typeof MAP.settings === "object") ? MAP.settings : {};

  /* Голая «#» — сливная ссылка или кнопка интерфейса? В разных репозиториях
   * по-разному, и ответ лежит в данных, а не здесь. В семействе minify.js
   * (1009 репозиториев) любая «#» уводила на партнёрку; а в
   * abuking-casino-pro «#» — это шторка меню, кнопка «ещё» и Support, и
   * считать её сливом значило бы увозить человека на партнёрку при попытке
   * открыть меню. Поэтому выключатель, а не догадка по разметке.
   */
  var BARE_HASH = SET.bare_hash === true;

  /* Весь сайт на партнёрку: ЛЮБАЯ внутренняя ссылка и любая кнопка уводят на
   * ключ по умолчанию.
   *
   * Тоже выключатель в данных, и тоже не догадка. Так устроен слив у 35
   * репозиториев: их скрипт (`runtime-core.min.js`, `hash-links.js`) не
   * перехватывал помеченные кнопки, а подменял `href` у `/`, `#` и путей
   * вроде `/pl-pl/` на один адрес — помеченных ссылок в их шаблонах нет
   * вовсе. Сведение 30.11 такой скрипт сняло, а работать по меткам там
   * нечему, и слив вставал молча: кнопка оставалась на вид живой.
   *
   * Исключения те же (`KEEP_OFF`): без них режим уводил бы человека на
   * партнёрку при попытке открыть меню или перейти по содержанию.
   */
  var INTERNAL = SET.internal_links === true;

  /* Чего не трогаем, даже когда голая «#» считается сливной.
   *
   * Список собран из тех вариантов, где его уже завели руками:
   * secure-links.js (.burger-toggle, .language-switcher, .game-nav-container,
   * #TableOfContents) и runtime-core.min.js (.primary-nav, .footer-nav).
   * Он существует ровно потому, что перехват «#» ломал меню и содержание —
   * и повторять это по одному репозиторию больше не нужно.
   */
  var KEEP_OFF = ".burger-toggle, .language-switcher, .lang-dropdown, .game-nav-container,"
    + " .primary-nav, .footer-nav, .mobile-dropdown-toggle, .subnav-toggle, .more-toggle,"
    + " #TableOfContents, [data-no-clickout]";

  function langBlocks() {
    var l = MAP && MAP.langs && typeof MAP.langs === "object" ? MAP.langs : null;
    if (!l) return null;
    var lang = norm(document.documentElement.getAttribute("lang"));
    if (lang && l[lang]) return l[lang];
    var dash = lang.indexOf("-");
    var short = dash > 0 ? lang.slice(0, dash) : "";
    if (short && l[short]) return l[short];
    return null;
  }

  /* Ссылки для этой страницы: общий блок, перекрытый языковым.
   *
   * Считается при первом клике, а не при загрузке: скрипт могут подключить
   * до того, как край сети выставит <html lang>.
   */
  var links = null;
  function linksFor() {
    if (links !== null) return links;
    if (!MAP) return (links = false);
    var base = MAP.links && typeof MAP.links === "object" ? MAP.links : {};
    var over = langBlocks();
    var out = base;
    if (over) {
      out = {};
      for (var k in base) if (Object.prototype.hasOwnProperty.call(base, k)) out[k] = base[k];
      for (var j in over) if (Object.prototype.hasOwnProperty.call(over, j)) out[j] = over[j];
    }
    /* Склад без пригодных ссылок — это ОТСУТСТВИЕ склада, а не пустой склад.
     *
     * Разница стоила бы кнопки. У десяти репозиториев `data/partner_urls.yaml`
     * — «похоронный» файл: шаблон его давно не читает, адрес знает только
     * `/go`, а внутри лежат сохранённые пары в прежнем виде, языком на самом
     * верху (`fr-tn:`), без `links` и `langs`. Такая карта непуста по виду и
     * пуста по делу: ключ в ней не находится, а проверка «карты нет» по
     * самому MAP не срабатывает — клик не уезжал бы НИКУДА и не прыгал бы по
     * якорю, то есть кнопка выглядела бы живой и молчала.
     */
    for (var any in out) {
      if (Object.prototype.hasOwnProperty.call(out, any)) return (links = out);
    }
    return (links = false);
  }

  /* Краулеры адреса партнёра не видят. Решение не этого файла: так устроены
   * все прежние варианты и серверная функция.
   */
  function isBot() {
    var ua = norm(navigator.userAgent);
    return /bot|crawl|spider|headless|phantom|preview|wget|curl|python|node/.test(ua)
      || !!navigator.webdriver;
  }

  function fragmentOf(href) {
    if (!href) return "";
    var i = href.indexOf("#");
    return i < 0 ? "" : norm(href.slice(i + 1)).replace(/^\/+|\/+$/g, "");
  }

  function isMarked(el) {
    if (el.hasAttribute("data-secure-link")
      || el.hasAttribute("data-play-key")
      || el.hasAttribute("data-go")
      || el.hasAttribute("data-k")) return true;
    if (norm(el.getAttribute("rel")).split(/\s+/).indexOf("sponsored") >= 0) return true;
    if (el.classList && el.classList.contains("js-go")) return true;
    if (BARE_HASH && norm(el.getAttribute("href")) === "#") return true;
    if (goKeyOf(el.getAttribute("href")) !== null) return true;
    return INTERNAL && isInternal(el);
  }

  /* Ссылка, которую разметка ведёт прямо в серверную функцию: `/go?k=ключ`.
   *
   * Так напечатано в шаблонах 291 репозитория, и до сведения это и было
   * правильно — адрес знал только эдж. Теперь адрес знает склад, и уводить
   * через `/go` незачем: ключ из такой ссылки разбирается здесь, а переход
   * идёт прямо на партнёрку. Шаблоны при этом не трогаются — правило одно и
   * живёт в одном файле, а не в 291 наборе шаблонов.
   *
   * Возвращает null, если это не `/go`; пустую строку, если ключа в ней нет
   * (тогда сработает ключ по умолчанию, как сработал бы и эдж).
   */
  function goKeyOf(href) {
    var h = norm(href);
    if (h !== "/go" && h.indexOf("/go?") !== 0) return null;
    var m = /[?&]k=([^&#]*)/.exec(h);
    return m ? decodeURIComponent(m[1]) : "";
  }

  /* Внутренняя ссылка или кнопка — для режима «весь сайт на партнёрку».
   *
   * Правило списано с прежних скриптов этих репозиториев: `/`, `#`, любой
   * путь от корня и любая кнопка; почта, телефон, `javascript:` и чужой
   * адрес — не слив. Чужое не трогаем ровно потому, что ссылка на
   * лицензию или на платёжную систему там настоящая.
   */
  function isInternal(el) {
    var tag = el.tagName;
    if (tag === "BUTTON" || norm(el.getAttribute("role")) === "button") return true;
    if (tag !== "A") return false;
    var href = norm(el.getAttribute("href"));
    if (!href) return false;
    if (href.indexOf("mailto:") === 0 || href.indexOf("tel:") === 0
      || href.indexOf("javascript:") === 0) return false;
    if (href === "/" || href === "#") return true;
    if (href.charAt(0) === "/" || href.charAt(0) === "#") return true;
    var origin = String(window.location.origin || "");
    return !!origin && href.indexOf(origin) === 0;
  }

  function keyOf(el) {
    var attr = norm(el.getAttribute("data-play-key") || el.getAttribute("data-k"));
    if (attr) return attr;
    var viaGo = goKeyOf(el.getAttribute("href"));
    if (viaGo !== null) return norm(viaGo);
    return fragmentOf(el.getAttribute("href"));
  }

  /* Ключ несёт страну: brandname_countrycode, если край сети выставил data-geo.
   *
   * Довод не наш и записан в assets/js/clickout.js: у одной конторы в разных
   * странах разные лицензии и нередко разные партнёрские программы, а HTML
   * один на все страны. Промах по ключу со страной перехода не теряет —
   * откатываемся на ключ без суффикса.
   */
  function geoKey(key) {
    var geo = norm(document.documentElement.getAttribute("data-geo"));
    if (!key || !geo || geo === "global" || !/^[a-z]{2}$/.test(geo)) return null;
    return key + "_" + geo;
  }

  function configFor(key, marked) {
    var map = linksFor();
    if (!map) return null;
    var geo = geoKey(key);
    var cfg = (geo && map[geo]) || (key && map[key]) || null;
    if (!cfg && marked) {
      var dflt = norm(SET.default_key) || "main";
      cfg = map[dflt] || null;
    }
    if (!cfg) return null;
    if (typeof cfg === "string") cfg = { offer_url: cfg };
    return (cfg.offer_url || cfg.offerUrl || cfg.partnerUrl) ? cfg : null;
  }

  /* Метка клика: sub_id_1 — домен, sub_id_2 — ключ, sub_id_3 — язык.
   *
   * Правило не наше, оно списано с эджа дословно (`functions/go.js`:
   * `sub_id_1` = hostname без `www.`, `sub_id_2` = ключ, `sub_id_3` = язык,
   * и каждая ставится ТОЛЬКО если её нет). Повторено здесь потому, что к
   * партнёру теперь ведут ДВА пути: прежде адрес знал один эдж, и метку
   * ставил он. У 236 репозиториев из 1627 клик шёл через `/go`, а после
   * сведения уходит прямо из склада — без этой функции метка пропала бы, и
   * статистика по домену обнулилась бы молча, то есть деньги считались бы
   * не тому.
   *
   * Собирается СТРОКОЙ, а не через `new URL` с `searchParams`. Разбор с
   * обратной сборкой перекодирует и то, чего не трогали: у 28 адресов в
   * запросе стоят фигурные скобки — `?sub_id={sub_id_1}&click_id={click_id}`,
   * собственный шаблон winahoraly, — и они уехали бы как
   * `%7Bsub_id_1%7D`, то есть партнёр получил бы вместо подстановки
   * литерал. Такой адрес и нашёлся в выгрузке офферов 01.12.2026.
   *
   * Якорь отрезается и возвращается на место: параметры после `#` в запрос
   * не попадают вовсе.
   */
  function markClick(address, key) {
    var raw = String(address);
    var hash = "";
    var at = raw.indexOf("#");
    if (at >= 0) { hash = raw.slice(at); raw = raw.slice(0, at); }
    function put(name, value) {
      if (!value) return;
      if (new RegExp("[?&]" + name + "=").test(raw)) return;
      raw += (raw.indexOf("?") >= 0 ? "&" : "?") + name + "=" + encodeURIComponent(value);
    }
    put("sub_id_1", String(window.location.hostname || "").toLowerCase().replace(/^www\./, ""));
    put("sub_id_2", key ? String(key).toLowerCase() : "");
    put("sub_id_3", norm(document.documentElement.getAttribute("lang")));
    return raw + hash;
  }

  function addressOf(cfg, key) {
    return markClick(cfg.offer_url || cfg.offerUrl || cfg.partnerUrl, key);
  }

  /* Серверного пути больше нет, и это решение владельца 01.12.2026: «нам
   * надо, чтобы все скрипты работали без эджа и панели. фулл статика».
   *
   * Прежде здесь стои́л уход на `/go?k=…`: адрес знал только эдж, а он
   * спрашивал его у панели. Теперь адрес знает склад каждого репозитория, и
   * спрашивать некого — `functions/go.js` снесены, панель в переходе не
   * участвует. Поэтому ключа, которого в складе нет, достаточно, чтобы клик
   * не уехал никуда: обращаться больше некуда, и выдумывать адрес нельзя.
   */

  /* Окно с отсчётом, если оно на странице.
   *
   * play-interstitial.js — не слив, а шаг перед ним: окно с отсчётом, кнопкой
   * «официальный сайт» и своими текстами. В 508 репозиториях прежний скрипт
   * передавал клик ему, и если бы канонический уводил человека сразу на
   * партнёрку, окно перестало бы показываться — молча, потому что переход
   * выглядел бы исправным.
   *
   * handlesClicks значит «я сам слушаю клики»: тогда не вмешиваемся вовсе.
   */
  function handedToPopup(key, cfg, el) {
    var pi = window.PlayInterstitial
    if (!pi || typeof pi.open !== "function") return false
    if (el && el.hasAttribute("data-play-interstitial-offer")) return false
    /* Адрес окну отдаётся УЖЕ с меткой: уводит по кнопке оно, а не мы, и
     * метка, поставленная только на нашем пути, терялась бы ровно там, где
     * человек дошёл до партнёра. Официальный сайт не метится — он не партнёр.
     */
    pi.open({
      key: key,
      offerUrl: addressOf(cfg, geoKey(key) || key),
      officialUrl: cfg.official_url || cfg.officialUrl,
    })
    return true
  }

  function leave(url, el, e) {
    /* Клик с модификатором и средний клик — это «открой в новой вкладке».
     * Прежние варианты гасили прыжок по якорю и на этом останавливались:
     * ссылка выглядела живой и не делала ничего.
     */
    var blank = (e && (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey))
      || (el && el.getAttribute("target") === "_blank");
    if (blank) {
      window.open(url, "_blank", "noopener,noreferrer");
      return;
    }
    window.location.href = url;
  }

  function onClick(e) {
    if (e.defaultPrevented) return;
    // Окно с отсчётом может слушать клики само — тогда это его дело, не наше.
    if (window.PlayInterstitial && window.PlayInterstitial.handlesClicks) return;
    var el = e.target && e.target.closest
      ? e.target.closest("a[href], a[data-play-key], [data-play-key], button, [role=button]")
      : null;
    if (!el) return;
    if (el.closest(KEEP_OFF)) return;

    var marked = isMarked(el);

    /* Погашенная кнопка перехода не делает, но и прыжка по якорю тоже.
     * Довод из clickout.js: бренд без партнёра собрал бы /go с ключом, под
     * которым пусто, и открыл вкладку с 404. Молчание честнее.
     */
    if (marked && (el.hasAttribute("data-no-partner")
      || el.getAttribute("aria-disabled") === "true"
      || (el.classList && el.classList.contains("is-disabled")))) {
      e.preventDefault();
      return;
    }

    var key = keyOf(el);
    var cfg = configFor(key, marked);
    if (cfg) {
      e.preventDefault();
      if (isBot()) return;
      /* Клик с модификатором — это «открой в новой вкладке»: окно с отсчётом
       * там ни к чему, человек просил вкладку, а не разговор.
       */
      var plain = !(e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
      if (plain && handedToPopup(key, cfg, el)) return;
      leave(addressOf(cfg, geoKey(key) || key), el, e);
      return;
    }

    /* Склада нет или ключа в нём нет — не делаем НИЧЕГО, и это не недосмотр.
     *
     * Прежде здесь был уход на `/go`, который знал адрес сам. С переходом на
     * полную статику спрашивать некого, и единственное честное поведение —
     * оставить ссылку ссылкой: помеченная кнопка без адреса не прыгает по
     * якорю и не уводит в пустоту, а обычный якорь `#faq` работает как якорь.
     * Пустой склад ловится сторожем `verify.cjs`, а не выдумкой в этом файле.
     */
    if (!linksFor() && marked) e.preventDefault();
  }

  /* Разметка: подставить безопасный href и пометить ссылку для поисковика.
   * Отдельно от клика, потому что это про HTML, а не про переход.
   */
  function dress() {
    var map = linksFor();
    if (!map) return;
    var nodes = document.querySelectorAll("a[data-secure-link], a[data-play-key], a.js-go");
    for (var i = 0; i < nodes.length; i++) {
      var a = nodes[i];
      if (a.closest(KEEP_OFF)) continue;
      var cfg = map[keyOf(a)];
      var fake = cfg && typeof cfg === "object" ? (cfg.fake_url || cfg.fakeUrl) : null;
      if (fake) a.setAttribute("href", fake);
      var rel = norm(a.getAttribute("rel")).split(/\s+/).filter(Boolean);
      var want = ["nofollow", "noopener", "sponsored"];
      for (var j = 0; j < want.length; j++) {
        if (rel.indexOf(want[j]) < 0) rel.push(want[j]);
      }
      a.setAttribute("rel", rel.join(" "));
    }
  }

  /* Слушателя ставим сразу, а не из DOMContentLoaded: скрипт подключают и с
   * defer, и в конце body, и из собранного бандла, а готовый DOM к моменту
   * запуска означал бы, что событие уже прошло и слушателя не будет вовсе.
   */
  document.addEventListener("click", onClick, true);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", dress);
  } else {
    dress();
  }
})();
