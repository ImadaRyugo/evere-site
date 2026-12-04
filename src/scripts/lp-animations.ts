import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);
// iOS Chrome等はツールバー収納で表示領域ごとリサイズされ resize が発火する。
// そのたびに全トリガーを再計算するとスクロール中にピンがガタつくため、
// モバイルのブラウザUI起因のリサイズでは refresh しない（幅変更時は通常どおり実行）
ScrollTrigger.config({ ignoreMobileResize: true });

let initialized = false;
// 起動演出の完了後に再生するヒーロー導入タイムライン（initStoryが構築）
let heroIntro: gsap.core.Timeline | null = null;

/**
 * スマホのモックの下のタブバーの名前を、タブの幅に収まるよう縮める（アプリの adjustsFontSizeToFit・minimumFontScale 0.8 と同じ）。
 * それでも入らない名前は、CSS で末尾を「…」にする
 */
function fitTabLabels(): void {
	const fit = () => {
		document.querySelectorAll<HTMLElement>('.lpt-label').forEach((label) => {
			label.style.fontSize = '';
			const base = parseFloat(getComputedStyle(label).fontSize);
			if (label.scrollWidth <= label.clientWidth) return;
			const scale = Math.max(0.8, label.clientWidth / label.scrollWidth);
			label.style.fontSize = `${(base * scale).toFixed(2)}px`;
		});
	};
	fit();
	document.fonts?.ready.then(fit);
}

export function initLp(): void {
	if (initialized) return;
	initialized = true;
	// LandingLayout の保険スクリプトに、モジュールが実行されたことを伝える
	document.documentElement.setAttribute('data-lp-init', '');

	const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	fitTabLabels();
	initNav();

	if (reduceMotion) {
		document.documentElement.classList.remove('lp-launching');
		document.querySelector('[data-launch]')?.remove();
		initSplitDemo(true);
		initScanDemo(true);
		showEverything();
		return;
	}

	initLenis();
	initStory();
	initLaunch();
	initSplitDemo(false);
	initScanDemo(false);
	initParticles();
	initBigWords();
	initReveals();
	initCounters();
	initRolls();
	initSettleChecks();
	initReviewsScore();
	initCtaIcon();
	initMagnetic();

	// ピンスペーサー追加後の最終レイアウトで全トリガー位置を確定させる
	// （load後にscriptが実行された場合、これがないとピンより先に作った
	//   トリガーの位置が古いまま残る）
	requestAnimationFrame(() => ScrollTrigger.refresh());
	window.addEventListener('load', () => ScrollTrigger.refresh());
}

/* ============================================================
   起動演出 — アプリアイコンをタップしてEvereが起動する体験を再現
   1. アイコンのみ表示（ページは全面オーバーレイで隠す）
   2. タップの押下ハイライト → アイコンが拡大しながらフォンへ展開
   3. 実アプリのスプラッシュ（白 + ネイビーロゴ）→ 支出画面
   4. フォンが本来の位置へ滑り込み、他要素が出現
   ============================================================ */

function initLaunch(): void {
	const html = document.documentElement;
	const overlay = document.querySelector<HTMLElement>('[data-launch]');

	const finish = () => {
		html.classList.remove('lp-launching');
		overlay?.remove();
		// 演出をスキップする場合、フォンの登場tweenは存在しない（launching時は
		// heroIntroに含めない）ため、CSSの初期非表示をここで明示的に解除する
		gsap.set('[data-phone]', { opacity: 1 });
		heroIntro?.play();
		ScrollTrigger.refresh();
	};

	if (!html.classList.contains('lp-launching')) {
		overlay?.remove();
		return;
	}

	const iconWrap = document.querySelector<HTMLElement>('[data-launch-icon]');
	const iconImg = iconWrap?.querySelector<HTMLElement>('img') ?? null;
	const label = iconWrap?.querySelector<HTMLElement>('span') ?? null;
	const phone = document.querySelector<HTMLElement>('[data-phone]');
	const wrap = document.querySelector<HTMLElement>('[data-phone-launch]');
	const scaler = document.querySelector<HTMLElement>('[data-phone-scale]');
	const splash = document.querySelector<HTMLElement>('[data-phone-splash]');
	const hint = document.querySelector<HTMLElement>('[data-story-hint]');

	// 要素が欠けている・スクロール位置が先頭でない（リロード復元等）場合はスキップ
	if (!overlay || !iconImg || !phone || !wrap || window.scrollY > 40) {
		finish();
		return;
	}

	const run = () => {
		// ブラウザのスクロール位置復元は load 後に起こることがあるため再チェック
		if (window.scrollY > 40) {
			finish();
			return;
		}
		const rect = phone.getBoundingClientRect();
		const iconRect = iconImg.getBoundingClientRect();
		if (rect.width === 0 || iconRect.width === 0) {
			finish();
			return;
		}
		// ズーム先は「画面中央」ではなく実際に表示されているアイコンの中心に合わせる。
		// iOS Safari/Chrome ではツールバーの表示状態で window.innerHeight が揺れ、
		// 画面中央の計算とfixed要素（アイコン）の見た目の中央がズレるため、
		// アイコンの実測座標を唯一の基準にする（実機の「アイコンからアプリが開く」挙動とも一致）
		//
		// 注意: SPでは親の [data-phone-scale] に fitPhone() の縮小scaleが掛かる。
		// wrap への x/y はそのローカル座標系で解釈され画面上では scale 倍に縮むため、
		// 画面上の距離を親scaleで割って指定する（画面高さが低い実機で顕在化するズレの原因）
		const parentScale =
			scaler && scaler.offsetWidth > 0
				? scaler.getBoundingClientRect().width / scaler.offsetWidth
				: 1;
		const dx = (iconRect.left + iconRect.width / 2 - (rect.left + rect.width / 2)) / parentScale;
		const dy = (iconRect.top + iconRect.height / 2 - (rect.top + rect.height / 2)) / parentScale;
		// startScale は画面上のサイズ比なので親scaleの影響を受けない（rect が実測値のため）
		const startScale = (iconRect.width * 1.02) / rect.width;

		gsap.set(wrap, { x: dx, y: dy, scale: startScale, autoAlpha: 0, transformOrigin: '50% 50%' });
		// フォン本体はCSSの初期非表示（html.lp-js [data-phone]）を明示的に解除
		// （通常はイントロのtweenが行うが、起動演出時はスキップされるため）
		gsap.set(phone, { opacity: 1 });
		if (splash) gsap.set(splash, { opacity: 1 });
		// スクロールヒントはストーリーのscrubタイムラインがインラインstyleを書き込み
		// CSSの visibility:hidden が効かないため、GSAP側で隠して演出完了時に出す
		if (hint) gsap.set(hint, { autoAlpha: 0 });

		gsap
			.timeline()
			// タップ: iOSの押下ハイライト（少し暗くなる）。実機同様、離した直後に展開が始まる
			.to(iconImg, { filter: 'brightness(0.72)', duration: 0.11, ease: 'power1.out' }, 0.55)
			.to(iconImg, { filter: 'brightness(1)', duration: 0.15 }, 0.66)
			// アプリ展開: ラベルが消え、アイコンが拡大しながらフォンにクロスフェード
			.to(label, { autoAlpha: 0, duration: 0.15 }, 0.62)
			.to(
				iconImg,
				{
					scale: (rect.width / iconRect.width) * 0.92,
					autoAlpha: 0,
					duration: 0.45,
					ease: 'power3.in',
					transformOrigin: '50% 50%',
				},
				0.66,
			)
			.to(wrap, { autoAlpha: 1, duration: 0.22, ease: 'power1.out' }, 0.74)
			.to(wrap, { scale: 1, duration: 0.5, ease: 'power3.out' }, 0.76)
			// スプラッシュを見せてから支出画面へ
			.to(splash, { opacity: 0, duration: 0.35, ease: 'power1.inOut' }, 1.95)
			// フォンが本来のレイアウト位置へ滑り込み、ページ全体が現れる
			.to(wrap, { x: 0, y: 0, duration: 0.95, ease: 'power3.inOut' }, 2.3)
			.to(overlay, { autoAlpha: 0, duration: 0.6, ease: 'power1.out' }, 2.38)
			.add(() => heroIntro?.play(), 2.55)
			.to(hint, { autoAlpha: 1, duration: 0.6, ease: 'power1.out' }, 2.55)
			.add(() => {
				html.classList.remove('lp-launching');
				overlay.remove();
				ScrollTrigger.refresh();
			}, 2.8);
	};

	if (document.readyState === 'complete') {
		requestAnimationFrame(run);
	} else {
		window.addEventListener('load', () => requestAnimationFrame(run), { once: true });
	}
}

/* ---------- nav glass ---------- */

function initNav(): void {
	const nav = document.querySelector('[data-nav]');
	if (!nav) return;
	const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 24);
	window.addEventListener('scroll', onScroll, { passive: true });
	onScroll();
}

/* ---------- reduced motion: static page ---------- */

function showEverything(): void {
	gsap.set('[data-reveal], [data-phone], [data-price-row], .lpm-card', {
		opacity: 1,
		clearProps: 'transform,filter',
	});
	document.querySelectorAll<HTMLElement>('[data-count]:not([data-roll])').forEach((el) => {
		const target = parseInt(el.dataset.count ?? '0', 10);
		el.textContent = (el.dataset.prefix ?? '') + target.toLocaleString('en-US');
	});
}

/* ---------- Lenis smooth scroll ---------- */

function initLenis(): void {
	const lenis = new Lenis({ duration: 1.15, smoothWheel: true });
	gsap.ticker.add((time) => lenis.raf(time * 1000));
	gsap.ticker.lagSmoothing(0);
	lenis.on('scroll', ScrollTrigger.update);

	document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => {
		a.addEventListener('click', (e) => {
			const id = a.getAttribute('href');
			const target = id && id.length > 1 ? document.querySelector(id) : null;
			if (target) {
				e.preventDefault();
				// 着地位置はCSSの scroll-margin-top が単一の情報源。
				// Lenis は要素指定の scrollTo で scroll-margin を自前で考慮するため、
				// ここで offset を足すと二重適用になる
				lenis.scrollTo(target as HTMLElement, { duration: 1.4 });
			}
		});
	});
}

/* ============================================================
   Story — 1台のフォンの中で物語が進むピン留めスクラブ
   S0 ヒーロー → S1 記録 → S2 共有 → S3 精算
   ============================================================ */

function initStory(): void {
	const pin = document.querySelector<HTMLElement>('[data-story-pin]');
	const phone = document.querySelector<HTMLElement>('[data-phone]');
	if (!pin || !phone) return;

	const scenes = gsap.utils.toArray<HTMLElement>('.lp-scene');
	const dots = gsap.utils.toArray<HTMLElement>('[data-story-progress] i');
	const hint = document.querySelector<HTMLElement>('[data-story-hint]');
	const cards = gsap.utils.toArray<HTMLElement>('[data-phone-view="expenses"] .lpx-card');
	const viewExpenses = document.querySelector<HTMLElement>('[data-phone-view="expenses"]');
	const viewSettle = document.querySelector<HTMLElement>('[data-phone-view="settlement"]');
	const toast = document.querySelector<HTMLElement>('[data-phone-toast]');
	// 下のタブバー（プロジェクト・支出・精算・設定）と、選んでいるタブの後ろの帯
	const tabs = gsap.utils.toArray<HTMLElement>('[data-phone-tab]');
	const tabPill = document.querySelector<HTMLElement>('[data-phone-tab-pill]');

	/* --- 導入（ロード時のヒーロー出現） ---
	   起動演出（initLaunch）実行時はフォンの登場をそちらに任せ、
	   テキストの出現は演出完了後に再生する */
	const launching = document.documentElement.classList.contains('lp-launching');
	const heroReveals = gsap.utils.toArray<HTMLElement>('.lp-scene--hero [data-reveal]');
	const intro = gsap.timeline({ paused: launching, defaults: { ease: 'power3.out' } });
	intro.fromTo(
		heroReveals,
		{ y: 28, opacity: 0, filter: 'blur(8px)' },
		{ y: 0, opacity: 1, filter: 'blur(0px)', duration: 0.9, stagger: 0.12 },
		launching ? 0 : 0.15,
	);
	if (!launching) {
		intro.fromTo(
			phone,
			{ y: 70, opacity: 0, scale: 0.94 },
			{ y: 0, opacity: 1, scale: 1, duration: 1.2 },
			0.4,
		);
	}
	heroIntro = intro;

	// フォンの浮遊ループ
	gsap.to(phone, {
		y: -8,
		duration: 3.2,
		ease: 'sine.inOut',
		yoyo: true,
		repeat: -1,
		delay: launching ? 5.2 : 1.8,
	});

	// マウス追従チルト（デスクトップのみ）
	const visual = document.querySelector<HTMLElement>('[data-hero-visual]');
	if (visual && window.matchMedia('(pointer: fine) and (min-width: 901px)').matches) {
		gsap.set(phone, { transformPerspective: 900 });
		const rotX = gsap.quickTo(phone, 'rotationX', { duration: 0.6, ease: 'power2.out' });
		const rotY = gsap.quickTo(phone, 'rotationY', { duration: 0.6, ease: 'power2.out' });
		visual.addEventListener('mousemove', (e) => {
			const rect = visual.getBoundingClientRect();
			rotY(((e.clientX - rect.left) / rect.width - 0.5) * 10);
			rotX(((e.clientY - rect.top) / rect.height - 0.5) * -8);
		});
		visual.addEventListener('mouseleave', () => {
			rotX(0);
			rotY(0);
		});
	}

	/* --- ストーリー初期状態 --- */
	scenes.forEach((sc, i) => gsap.set(sc, { autoAlpha: i === 0 ? 1 : 0 }));
	gsap.set(cards.slice(2), { opacity: 0, y: 26 }); // カード3〜5はS1で積まれる

	// 精算画面の内部をゼロ状態に（S3で伸ばす）
	const progressFill = viewSettle?.querySelector<HTMLElement>('.lps-progress i') ?? null;
	const progressLabel = viewSettle?.querySelector<HTMLElement>('.lps-progress-row b') ?? null;
	const targetPercent = progressLabel ? parseInt(progressLabel.textContent || '0', 10) : 0;
	const chartBars = viewSettle
		? gsap.utils.toArray<HTMLElement>('.lpc-bars i', viewSettle)
		: [];
	const chartTips = viewSettle ? gsap.utils.toArray<HTMLElement>('.lpc-tip', viewSettle) : [];
	// カテゴリ別のバー（目標幅はインラインstyleから取得してからゼロに）
	const catBars = viewSettle
		? gsap.utils.toArray<HTMLElement>('.lpg-bar .track i', viewSettle)
		: [];
	const catTargets = catBars.map((b) => b.style.width);
	const catLabels = viewSettle
		? gsap.utils.toArray<HTMLElement>('.lpg-bar b', viewSettle)
		: [];
	const catPercents = catLabels.map((l) => parseInt(l.textContent || '0', 10));
	catBars.forEach((b) => gsap.set(b, { width: 0 }));
	catLabels.forEach((l) => (l.textContent = '0%'));
	if (progressFill) gsap.set(progressFill, { width: 0 });
	if (progressLabel) progressLabel.textContent = '0%';

	// サマリーカードの数値（7件 / 8,750 THB / ≈ 36,700 JPY）もゼロから数える。
	// 「7件」「8,750 THB」等から数値部分だけを取り出し、前後の文字はそのまま残す
	const summaryCounters = (
		viewSettle
			? gsap.utils.toArray<HTMLElement>(
					'.lps-card:first-child .lps-row .val, .lps-card:first-child .big, .lps-card:first-child .col .sub',
					viewSettle,
				)
			: []
	).flatMap((el) => {
		const original = el.textContent ?? '';
		const m = original.match(/\d[\d,]*/);
		if (!m || m.index === undefined) return [];
		const target = parseInt(m[0].replace(/,/g, ''), 10);
		const comma = m[0].includes(',');
		const format = (v: number) =>
			original.slice(0, m.index) +
			(comma ? v.toLocaleString('en-US') : String(v)) +
			original.slice(m.index! + m[0].length);
		el.textContent = format(0);
		return [{ el, target, format }];
	});
	chartBars.forEach((b) => gsap.set(b, { scaleY: 0, transformOrigin: 'bottom center' }));
	if (chartTips.length) gsap.set(chartTips, { opacity: 0, y: 6 });

	const isMobile = window.matchMedia('(max-width: 900px)').matches;

	// SP: フォン全体を実測して 100svh に収まるようスケーリング
	const scaler = document.querySelector<HTMLElement>('[data-phone-scale]');
	const copyBox = document.querySelector<HTMLElement>('.lp-story-copy');
	const fitPhone = () => {
		if (!scaler) return;
		if (!window.matchMedia('(max-width: 900px)').matches) {
			scaler.style.transform = '';
			return;
		}
		const avail =
			pin.clientHeight - 88 - (copyBox?.offsetHeight ?? 0) - 24;
		const natural = phone.offsetHeight;
		const scale = Math.min(1, avail / natural);
		scaler.style.transform = scale < 1 ? `scale(${scale.toFixed(3)})` : '';
	};
	fitPhone();
	// 幅が変わったとき（回転・ウィンドウリサイズ）だけ再計算する。
	// iOS Chrome はスクロールでツールバーが収納されると表示領域自体が高くなり
	// resize が発火するため、高さだけの変化で再計算するとスクロール中に
	// 縮小が解除されてフォンが巨大化してしまう（Safariはバーを被せるだけで発火しない）
	let fitWidth = window.innerWidth;
	window.addEventListener('resize', () => {
		if (window.innerWidth === fitWidth) return;
		fitWidth = window.innerWidth;
		fitPhone();
	});

	/* --- マスタータイムライン（スクラブ） ---
	   レシートの読み取りは 2 つの場面に分ける。S1「撮るだけ」= 撮る〜AI の光、S1b「AI がそのまま記録」= プリンター〜一覧へ。
	   読み取りは別のタイムライン（scanTl）で、進み具合 = 「時間で自動に進んだ分」と「スクロールした分」の大きいほう。
	   止まっていれば自動で流れ、スクロールし続ければ早送りになる（飛ばさない）。時間は場面の中では前にしか進まない。
	   S1 より上へ戻ったら最初へ、共有の場面へ進んだら最後へ。
	   S2 以降は SHIFT だけ後ろへずらし、スクロールの量も同じ割合で増やす（ほかのシーンの速さは変えない） */
	const scan = phone.querySelector<HTMLElement>('[data-phone-scan]');
	const scanTarget = phone.querySelector<HTMLElement>('[data-scan-target]');
	// SP はフォンが下から上がってくる途中（〜2.1）なので、上がりきる頃から始める
	const SCAN_AT = isMobile ? 1.9 : 1.3;
	const SPLIT_AT = 4.3; // S1 → S1b（読み取りのタイムラインでは SCAN_SPLIT）
	// 共有の場面へ進むのは 3.5 + SHIFT（S1b の長さ = SHIFT - 0.8）。
	// S1b はレシートが閉じたら動くものがないので、閉じてから共有までのスクロールの量を PC と SP でそろえる
	// （SP は同じ長さを進めるのに PC の約 1.5 倍スクロールが要るので、そのぶん短く: PC 2.4 / SP 1.8）
	const SHIFT = scan ? (isMobile ? 2.6 : 3.2) : 0;
	const BASE_LEN = 9.8;
	const SCAN_SPLIT = 3.5; // プリンターが降りてくるところ
	const SCAN_SPEED = 1.5; // 自動で進む速さ（1 = アプリと同じ）
	let scanTl: gsap.core.Timeline | null = null;
	let storyT = 0; // スクロール位置をマスタータイムラインの時間に直したもの（scrub の遅れなし）
	const scrollPercent = Math.round(((isMobile ? 500 : 340) * (BASE_LEN + SHIFT)) / BASE_LEN);
	const tl = gsap.timeline({
		defaults: { ease: 'power2.out' },
		scrollTrigger: {
			trigger: pin,
			start: 'top top',
			// SPはスワイプでスクロール速度が速く、シーンが一瞬で切り替わってしまうため
			// 必要なスクロール量を1.5倍にして各アニメーションを見せる時間を確保する
			// （S1 が短かったときは SP 500%・PC 340%。S1 を伸ばした分を同じ割合で足す）
			end: `+=${scrollPercent}%`,
			pin: true,
			scrub: 0.6,
			anticipatePin: 1,
			invalidateOnRefresh: true,
			onUpdate: (self) => {
				// シーン進行ドット
				const t = self.progress * tl.duration();
				storyT = t;
				const steps = scan ? [1.2, SPLIT_AT + 0.3, 3.8 + SHIFT, 6.2 + SHIFT] : [1.2, 3.8, 6.2];
				const idx = steps.filter((s) => t >= s).length;
				dots.forEach((d, i) => d.classList.toggle('active', i === idx));
			},
		},
	});

	const swapScene = (from: number, to: number, at: number) => {
		tl.to(scenes[from], { autoAlpha: 0, y: -30, duration: 0.5, ease: 'power2.in' }, at);
		tl.fromTo(
			scenes[to],
			{ autoAlpha: 0, y: 34 },
			{ autoAlpha: 1, y: 0, duration: 0.6 },
			at + 0.3,
		);
	};

	// スクロールヒントは開始直後に消す。
	// scrubタイムラインに入れると refresh のたびに開始値（表示状態）が
	// インラインstyleで書き戻され、起動演出中の非表示が壊れるため独立トリガーにする
	if (hint) {
		ScrollTrigger.create({
			start: 10,
			end: 'max',
			onEnter: () => gsap.to(hint, { autoAlpha: 0, duration: 0.3 }),
			onLeaveBack: () => gsap.to(hint, { autoAlpha: 1, duration: 0.3 }),
		});
	}

	// S0 → S1: ヒーローのプロジェクト一覧から、選択中のプロジェクト（1つ目）の支出一覧へ。
	// レシートの読み取りがあるときは、読み取りの画面が全体を覆ってから裏で切り替える（一覧を挟まずにプロジェクト一覧 → 撮影へ）
	const projectsView = phone.querySelector<HTMLElement>('[data-phone-projects]');
	const toExpenses = (target: gsap.core.Timeline, at: number, duration: number) => {
		if (!projectsView || !tabs[0] || !tabs[1]) return;
		target.to(projectsView, { autoAlpha: 0, duration }, at);
		// タブバー: 選んでいるタブを支出へ（アイコンが塗りに。後ろの帯はタブ 1 つ分右へ）
		target.to(tabs[0], { '--on': 0, duration }, at);
		target.to(tabs[1], { '--on': 1, duration }, at);
		if (tabPill) target.to(tabPill, { xPercent: 100, duration }, at);
	};
	if (!scan) toExpenses(tl, 0.42, 0.35);
	swapScene(0, 1, 0.9);
	if (isMobile) {
		// SPではヒーロー時にフォンが下に覗いており、S1で全体が上がってくる。
		// 短い距離で一気に動くと速く見えるため、早めに始めて長い距離をゆっくり追従させる
		gsap.set(visual, { yPercent: 46 });
		tl.to(visual, { yPercent: 0, duration: 1.6, ease: 'power1.inOut' }, 0.5);
	}
	// S1 の中身: アプリのレシートの読み取り（PhoneMockup.astro の data-phone-scan）。時間は scanAt から。
	// 撮る → 浮いて四隅が吸着 → AI の光 → プリンターへ吸い込まれる → 確認の紙が印刷されて出てくる →
	// 角をめくってちぎって登録 → 完了 → 一覧へ（ReceiptScanScreen.tsx・ScanStage.tsx・paperFeed.ts・PrinterBar.tsx・ReceiptConfirm.tsx の順番と時間の比）
	if (scan) {
		const s = gsap.timeline({ paused: true, defaults: { ease: 'power2.out' } });
		scanTl = s;
		const T = 0;
		const q = <E extends HTMLElement = HTMLElement>(sel: string) => scan.querySelector<E>(sel);
		const qa = (sel: string) => gsap.utils.toArray<HTMLElement>(sel, scan);
		const screen = scan.parentElement as HTMLElement;
		const setScale = () => scan.style.setProperty('--k', String(screen.clientWidth / 393));
		setScale();
		window.addEventListener('resize', setScale);

		const rc = q('[data-scan-rc]')!;
		const feed = rc.parentElement as HTMLElement;
		const glow = q('[data-scan-glow]')!;
		const corners = qa('[data-scan-corner]');
		const bg = q('[data-scan-bg]')!;
		const paper = q('[data-scan-paper]')!;
		const printer = q('[data-scan-printer]')!;
		const sweep = q('[data-scan-sweep]')!;
		const bloom = q('[data-scan-bloom]')!;

		// 撮ったレシートの形（ファインダーの座標。ScanStage の LIFT_SCALE / LIFT_Y / 四隅の INSET）
		const FW = 361;
		const FH = 566;
		const ANGLE = -3.5;
		const LIFT = 1.035;
		const rcBox = () => {
			const w = rc.offsetWidth;
			const h = rc.offsetHeight;
			return { w, h, cx: feed.offsetLeft + rc.offsetLeft + w / 2, cy: feed.offsetTop + rc.offsetTop + h / 2 };
		};
		const SIGN = [
			[-1, -1],
			[1, -1],
			[1, 1],
			[-1, 1],
		];
		const VERTEX = [
			[14, 14],
			[FW - 14, 14],
			[FW - 14, FH - 14],
			[14, FH - 14],
		];
		const cornerTarget = (i: number) => {
			const { w, h, cx, cy } = rcBox();
			const a = (ANGLE * Math.PI) / 180;
			const lx = (SIGN[i][0] * w * LIFT) / 2;
			const ly = (SIGN[i][1] * h * LIFT) / 2;
			return {
				x: cx + lx * Math.cos(a) - ly * Math.sin(a) + SIGN[i][0] * 4 - VERTEX[i][0],
				y: cy + lx * Math.sin(a) + ly * Math.cos(a) - 5 + SIGN[i][1] * 4 - VERTEX[i][1],
			};
		};
		// 紙の上端を排出口（ファインダーの上から 11.5pt）へ合わせる位置と、下端まで送り込んだ位置
		const alignY = () => {
			const { h, cy } = rcBox();
			return 11.5 - (cy - (h * LIFT) / 2);
		};
		const fedY = () => alignY() - (rcBox().h * LIFT + 12);

		gsap.set(scan, { autoAlpha: 0, yPercent: 100 });
		gsap.set(rc, { rotation: ANGLE, scale: 1, y: 0, opacity: 1 });
		gsap.set(glow, { opacity: 0, '--f': 0, '--full': 0 });
		gsap.set(printer, { y: -40, opacity: 0 });
		gsap.set(paper, { yPercent: 0, y: () => -(paper.offsetHeight + 12), rotation: 0, opacity: 1 });

		// 「＋」→「レシートを読み取る」: 下から全画面で開く
		s.to(scan, { autoAlpha: 1, yPercent: 0, duration: 0.45, ease: 'power3.out' }, T);
		// 読み取りの画面が覆いきったら、裏でプロジェクト一覧 → 支出一覧へ（閉じたときに支出一覧が見える）
		toExpenses(s, T + 0.46, 0.01);
		// 撮る: シャッターと白い光（0.55 → 0.35 秒で消える）
		s.to(q('[data-scan-shutter]'), { scale: 0.9, duration: 0.08, yoyo: true, repeat: 1, ease: 'power1.inOut' }, T + 1.1);
		s.fromTo(q('[data-scan-flash]'), { opacity: 0.55 }, { opacity: 0, duration: 0.35, ease: 'none', immediateRender: false }, T + 1.18);
		s.to(qa('[data-scan-hint]'), { opacity: 0, duration: 0.1 }, T + 1.18);
		s.to(q('[data-scan-ctrl]'), { opacity: 0, duration: 0.15 }, T + 1.25);
		s.to(q('[data-scan-reading]'), { opacity: 1, duration: 0.2 }, T + 1.4);
		// 浮かせる・背景を暗くぼかす・四隅が吸い付く
		s.to(rc, { scale: LIFT, y: -5, boxShadow: '0 18px 20px rgba(0,0,0,0.5)', duration: 0.7, ease: 'back.out(1.3)' }, T + 1.27);
		s.to(bg, { filter: 'brightness(0.48) saturate(0.8) blur(5px)', duration: 0.65, ease: 'power3.out' }, T + 1.27);
		corners.forEach((c, i) => {
			s.to(c, { x: () => cornerTarget(i).x, y: () => cornerTarget(i).y, duration: 0.62, ease: 'back.out(1.6)' }, T + 1.32 + i * 0.022);
		});
		s.to(corners, { filter: 'drop-shadow(0 0 6px rgba(245,185,234,0.9))', duration: 0.35 }, T + 1.95);
		// AI の光: 上から両側へ回って一周し、色がゆっくり巡る
		s.to(glow, { opacity: 1, duration: 0.3 }, T + 1.9);
		s.to(glow, { '--f': 1, duration: 0.5, ease: 'power3.out' }, T + 1.9);
		// 一周つながったら回り込みのマスクを外す（マスクのままだと下端に継ぎ目のすき間が残る）
		s.to(glow, { '--full': 1, duration: 0.15, ease: 'none' }, T + 2.25);

		// 値を取り出してプリンターへ（paperFeed.ts の順番。LP では間を詰めて約 0.6 倍の長さに）
		const X = T + 3.5;
		s.to(printer, { y: 0, opacity: 1, duration: 0.35, ease: 'back.out(1.6)' }, X);
		s.to(bg, { opacity: 0, duration: 0.3, ease: 'power1.inOut' }, X + 0.05);
		s.to([glow, ...corners], { opacity: 0, duration: 0.22, ease: 'power1.inOut' }, X + 0.1);
		s.to(rc, { rotation: 0, y: alignY, duration: 0.25, ease: 'power1.inOut' }, X + 0.3);
		s.to(rc, { y: fedY, boxShadow: '0 18px 20px rgba(0,0,0,0)', duration: 0.9, ease: 'power1.in' }, X + 0.6);
		s.to(q('[data-scan-cam]'), { opacity: 0, duration: 0.4 }, X + 1.4);
		// 排出口の光が 1 往復（1.2 秒）してから、確認の紙が出てくる
		const P = X + 1.55;
		s.set(sweep, { opacity: 1 }, P);
		s.to(sweep, { xPercent: 240, duration: 0.6, ease: 'power1.inOut' }, P).to(sweep, { xPercent: -110, duration: 0.6, ease: 'power1.inOut' });
		s.to(bloom, { keyframes: [{ opacity: 1, duration: 0.26 }, { opacity: 0.25, duration: 0.34 }, { opacity: 0.9, duration: 0.26 }, { opacity: 0, duration: 0.34 }] }, P);
		s.set(sweep, { opacity: 0 }, P + 1.2);

		// 確認: タイトルが変わり、紙が少しずつ印刷されて出てくる（感熱プリンターの送り）
		const R = P + 1.2;
		s.to(q('[data-scan-title="camera"]'), { opacity: 0, duration: 0.15 }, R);
		s.to(q('[data-scan-title="review"]'), { opacity: 1, duration: 0.2 }, R + 0.1);
		s.to(paper, { y: 0, duration: 1.5, ease: 'steps(30)' }, R + 0.1);
		s.to(q('[data-scan-retake]'), { opacity: 1, duration: 0.2 }, R + 1.6);

		// 支出一覧へ（ちぎって登録する操作と完了の画面は省き、確認の紙を見せたあと閉じると一覧に入っている）
		const L = R + 3.4;
		s.to(cards.slice(2), { opacity: 1, y: 0, duration: 0.01 }, L - 0.05);
		s.to(scan, { yPercent: 100, duration: 0.55, ease: 'power2.in' }, L);
		s.set(scan, { autoAlpha: 0 }, L + 0.55);
		if (scanTarget) {
			s.fromTo(
				scanTarget,
				{ borderColor: 'rgba(255,255,255,0.08)' },
				{ borderColor: 'rgba(110,231,160,0.55)', duration: 0.25, yoyo: true, repeat: 1 },
				L + 0.6,
			);
		}

		// 読み取りの進み具合を毎フレーム決める
		const END = s.duration();
		const B_AT = 3.5 + SHIFT; // 共有の場面へ
		// 場面ごとに [マスターの開始, スクロールで最後まで見せ終わる位置, 読み取りの開始, 読み取りの終わり]
		const segs = [
			[SCAN_AT, SPLIT_AT - 0.25, 0, SCAN_SPLIT - 0.01],
			[SPLIT_AT, B_AT - 0.3, SCAN_SPLIT, END],
		];
		// 2 つ目の場面は、確認の紙が出たところ（HOLD）で止めて待つ。そこから下へスクロールしたら閉じて一覧へ
		const HOLD = L - 0.06;
		let holdT = -1; // HOLD に着いたときのスクロール位置
		let cur = 0;
		gsap.ticker.add((_time, dt) => {
			const t = storyT;
			let next: number;
			if (t < SCAN_AT) next = 0;
			else if (t >= B_AT) next = END;
			else {
				const inB = t >= SPLIT_AT;
				const [t0, t1, a, b] = inB ? segs[1] : segs[0];
				if (!inB) holdT = -1;
				else if (holdT < 0 && cur >= HOLD) holdT = t;
				const closing = inB && holdT >= 0 && t > holdT + 0.05;
				const limit = inB && !closing ? Math.max(HOLD, Math.min(cur, b)) : b;
				const byScroll = a + Math.min(1, (t - t0) / (t1 - t0)) * (b - a);
				const byTime = Math.min(limit, Math.max(cur, a) + (dt / 1000) * SCAN_SPEED);
				next = Math.min(b, Math.max(a, byTime, byScroll));
			}
			if (next !== cur) {
				cur = next;
				s.time(cur);
			}
		});
	} else {
		cards.slice(2).forEach((card, i) => {
			tl.to(card, { opacity: 1, y: 0, duration: 0.4 }, 1.55 + i * 0.32);
		});
	}

	// S1 → S2: 共有（トースト通知が降りる）
	if (scan) swapScene(1, 2, SPLIT_AT);
	const SHARE = scan ? 3 : 2;
	swapScene(SHARE - 1, SHARE, 3.5 + SHIFT);
	if (toast) {
		// 通知はシーン共有の間しっかり見せる（在画面時間を長めに確保）
		tl.to(toast, { y: 0, opacity: 1, duration: 0.5, ease: 'back.out(1.6)' }, 3.9 + SHIFT);
		// 通知の支払い（読み取りで追加したもの）のカードを光らせる
		const notified = scanTarget ?? cards[1];
		if (notified) {
			tl.fromTo(
				notified,
				{ borderColor: 'rgba(255,255,255,0.08)' },
				{ borderColor: 'rgba(110,231,160,0.45)', duration: 0.35, yoyo: true, repeat: 1, immediateRender: false },
				4.4 + SHIFT,
			);
		}
		tl.to(toast, { y: '-160%', opacity: 0, duration: 0.4, ease: 'power2.in' }, 5.75 + SHIFT);
	}

	// S2 → S3: 精算（画面切替 → グラフが伸びる）
	swapScene(SHARE, SHARE + 1, 5.9 + SHIFT);
	if (viewExpenses && viewSettle) {
		tl.to(viewExpenses, { autoAlpha: 0, x: -16, duration: 0.4 }, 6.3 + SHIFT);
		tl.fromTo(viewSettle, { autoAlpha: 0, x: 18 }, { autoAlpha: 1, x: 0, duration: 0.5 }, 6.55 + SHIFT);
	}
	if (tabs[1] && tabs[2]) {
		// 支出のタブを選んだ状態にするのは読み取りのタイムライン（toExpenses）なので、戻したときの値を決めておく
		tl.fromTo(tabs[1], { '--on': 1 }, { '--on': 0, duration: 0.3, immediateRender: false }, 6.4 + SHIFT);
		tl.fromTo(tabs[2], { '--on': 0 }, { '--on': 1, duration: 0.3, immediateRender: false }, 6.4 + SHIFT);
		if (tabPill) {
			tl.fromTo(tabPill, { xPercent: 100 }, { xPercent: 200, duration: 0.35, ease: 'power2.inOut', immediateRender: false }, 6.4 + SHIFT);
		}
	}
	// サマリーの数値カウントアップ（精算状況の%と同じ増え方で、少しだけ先行して上から流す）
	summaryCounters.forEach(({ el, target, format }) => {
		const counter = { val: 0 };
		tl.to(
			counter,
			{
				val: target,
				duration: 1.1,
				ease: 'power2.inOut',
				onUpdate: () => {
					el.textContent = format(Math.round(counter.val));
				},
			},
			6.9 + SHIFT,
		);
	});
	if (progressFill && progressLabel) {
		const counter = { val: 0 };
		tl.to(progressFill, { width: `${targetPercent}%`, duration: 1.1, ease: 'power2.inOut' }, 7.0 + SHIFT);
		tl.to(
			counter,
			{
				val: targetPercent,
				duration: 1.1,
				ease: 'power2.inOut',
				onUpdate: () => {
					progressLabel.textContent = `${Math.round(counter.val)}%`;
				},
			},
			7.0 + SHIFT,
		);
	}
	if (chartBars.length) {
		tl.to(chartBars, { scaleY: 1, duration: 0.7, stagger: 0.12, ease: 'power3.out' }, 7.3 + SHIFT);
	}
	if (chartTips.length) {
		tl.to(chartTips, { opacity: 1, y: 0, duration: 0.4, ease: 'back.out(2)', stagger: 0.12 }, 8.2 + SHIFT);
	}
	catBars.forEach((bar, i) => {
		tl.to(bar, { width: catTargets[i], duration: 0.7, ease: 'power2.inOut' }, 7.5 + SHIFT + i * 0.15);
		const counter = { val: 0 };
		tl.to(
			counter,
			{
				val: catPercents[i],
				duration: 0.7,
				ease: 'power2.inOut',
				onUpdate: () => {
					catLabels[i].textContent = `${Math.round(counter.val)}%`;
				},
			},
			7.5 + SHIFT + i * 0.15,
		);
	});

	// 余韻
	tl.to({}, { duration: 1.2 }, 8.6 + SHIFT);
}

/* ============================================================
   通貨パーティクル（軽量2Dキャンバス / ストーリー背景）
   ============================================================ */

function initParticles(): void {
	const canvas = document.querySelector<HTMLCanvasElement>('[data-story-canvas]');
	const pinEl = document.querySelector<HTMLElement>('[data-story-pin]');
	if (!canvas || !pinEl) return;
	const ctx = canvas.getContext('2d');
	if (!ctx) return;

	const GLYPHS = ['¥', '$', '€', '฿', '₩', '£'];
	const dpr = Math.min(window.devicePixelRatio || 1, 2);
	let width = 0;
	let height = 0;
	let running = false;
	let rafId = 0;

	interface P {
		x: number;
		y: number;
		vx: number;
		vy: number;
		size: number;
		alpha: number;
		glyph: string;
	}
	let particles: P[] = [];
	const pointer = { x: -9999, y: -9999 };

	const resize = () => {
		width = pinEl.clientWidth;
		height = pinEl.clientHeight;
		canvas.width = width * dpr;
		canvas.height = height * dpr;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		const count = width < 700 ? 20 : 34;
		particles = Array.from({ length: count }, () => ({
			x: Math.random() * width,
			y: Math.random() * height,
			vx: (Math.random() - 0.5) * 0.25,
			vy: (Math.random() - 0.5) * 0.25,
			size: 11 + Math.random() * 13,
			alpha: 0.05 + Math.random() * 0.1,
			glyph: GLYPHS[Math.floor(Math.random() * GLYPHS.length)],
		}));
	};

	const frame = () => {
		if (!running) return;
		ctx.clearRect(0, 0, width, height);
		const light = document.documentElement.dataset.theme === 'light';
		const base = light ? '23, 24, 29' : '244, 244, 245';
		for (const p of particles) {
			// ポインタ反発
			const dx = p.x - pointer.x;
			const dy = p.y - pointer.y;
			const dist = Math.hypot(dx, dy);
			if (dist < 130 && dist > 0.01) {
				const force = ((130 - dist) / 130) * 0.5;
				p.vx += (dx / dist) * force;
				p.vy += (dy / dist) * force;
			}
			p.vx *= 0.985;
			p.vy *= 0.985;
			// 最低限の漂流
			p.vx += (Math.random() - 0.5) * 0.01;
			p.vy += (Math.random() - 0.5) * 0.01;
			p.x += p.vx;
			p.y += p.vy;
			if (p.x < -30) p.x = width + 30;
			if (p.x > width + 30) p.x = -30;
			if (p.y < -30) p.y = height + 30;
			if (p.y > height + 30) p.y = -30;
			ctx.font = `600 ${p.size}px sans-serif`;
			ctx.fillStyle = `rgba(${base}, ${p.alpha})`;
			ctx.fillText(p.glyph, p.x, p.y);
		}
		rafId = requestAnimationFrame(frame);
	};

	pinEl.addEventListener('pointermove', (e) => {
		const rect = pinEl.getBoundingClientRect();
		pointer.x = e.clientX - rect.left;
		pointer.y = e.clientY - rect.top;
	});
	pinEl.addEventListener('pointerleave', () => {
		pointer.x = -9999;
		pointer.y = -9999;
	});
	window.addEventListener('resize', resize);
	resize();

	// ストーリーが見えている間だけ描画
	ScrollTrigger.create({
		trigger: pinEl,
		start: 'top bottom',
		end: 'bottom top',
		onToggle: (self) => {
			running = self.isActive;
			if (running) {
				rafId = requestAnimationFrame(frame);
			} else {
				cancelAnimationFrame(rafId);
			}
		},
	});
}

/* ---------- 巨大アウトラインタイポの視差 ---------- */

function initBigWords(): void {
	document.querySelectorAll<HTMLElement>('[data-bigword]').forEach((el) => {
		const track = el.querySelector<HTMLElement>('.lp-bigword-track');
		if (!track) return;
		const dir = parseInt(el.dataset.direction ?? '1', 10);
		gsap.fromTo(
			track,
			{ xPercent: dir > 0 ? -22 : 0 },
			{
				xPercent: dir > 0 ? 0 : -22,
				ease: 'none',
				scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true },
			},
		);
	});
}

/* ---------- generic scroll reveals ---------- */

function initReveals(): void {
	const targets = gsap.utils
		.toArray<HTMLElement>('[data-reveal]')
		.filter((el) => !el.closest('.lp-story') && !el.classList.contains('lp-step'));

	targets.forEach((el) => {
		gsap.fromTo(
			el,
			{ y: 36, opacity: 0 },
			{
				y: 0,
				opacity: 1,
				duration: 0.9,
				ease: 'power3.out',
				scrollTrigger: { trigger: el, start: 'top 86%', toggleActions: 'play none none none' },
			},
		);
	});

	ScrollTrigger.batch('.lp-step', {
		start: 'top 88%',
		once: true,
		onEnter: (els) =>
			gsap.fromTo(
				els,
				{ opacity: 0, y: 32 },
				{ opacity: 1, y: 0, stagger: 0.12, duration: 0.8, ease: 'power3.out' },
			),
	});

	ScrollTrigger.batch('.lpm-card', {
		start: 'top 90%',
		once: true,
		onEnter: (els) =>
			gsap.fromTo(
				els,
				{ opacity: 0, y: 26 },
				{ opacity: 1, y: 0, stagger: 0.08, duration: 0.7, ease: 'power3.out' },
			),
	});

	ScrollTrigger.batch('[data-price-row]', {
		start: 'top 94%',
		once: true,
		onEnter: (els) =>
			gsap.fromTo(
				els,
				{ opacity: 0, y: 14 },
				{ opacity: 1, y: 0, stagger: 0.05, duration: 0.5, ease: 'power2.out' },
			),
	});

	document.querySelectorAll('.lp-faq-q').forEach((btn) => {
		btn.addEventListener('click', () => setTimeout(() => ScrollTrigger.refresh(), 500));
	});
}

/* ---------- number counters ---------- */

function initCounters(): void {
	document.querySelectorAll<HTMLElement>('[data-count]:not([data-roll])').forEach((el) => {
		const target = parseInt(el.dataset.count ?? '0', 10);
		const prefix = el.dataset.prefix ?? '';
		const obj = { val: 0 };
		el.textContent = prefix + '0';
		gsap.to(obj, {
			val: target,
			duration: 1.6,
			ease: 'power2.out',
			onUpdate: () => {
				el.textContent = prefix + Math.round(obj.val).toLocaleString('en-US');
			},
			scrollTrigger: { trigger: el, start: 'top 85%', toggleActions: 'play none none none' },
		});
	});
}

/* ---------- スロット式ローリング数字 ---------- */

function initRolls(): void {
	document.querySelectorAll<HTMLElement>('[data-count][data-roll]').forEach((el) => {
		const target = parseInt(el.dataset.count ?? '0', 10);
		const prefix = el.dataset.prefix ?? '';
		const finalText = prefix + target.toLocaleString('en-US');

		// 桁ごとに0-9の縦スタックを構築
		el.classList.add('lp-roll');
		el.textContent = '';
		const cols: { el: HTMLElement; digit: number }[] = [];
		for (const ch of finalText) {
			const col = document.createElement('span');
			col.className = 'col';
			if (/[0-9]/.test(ch)) {
				for (let d = 0; d <= 9; d++) {
					const cell = document.createElement('b');
					cell.textContent = String(d);
					col.appendChild(cell);
				}
				cols.push({ el: col, digit: parseInt(ch, 10) });
			} else {
				col.textContent = ch;
			}
			el.appendChild(col);
		}

		ScrollTrigger.create({
			trigger: el,
			start: 'top 85%',
			once: true,
			onEnter: () => {
				cols.forEach((c, i) => {
					// セル高は実測（scrollHeight/10）。yPercentだとflexに
					// 潰された要素自身の高さ基準になり移動量が1/10になる
					const cell = c.el.scrollHeight / 10;
					gsap.fromTo(
						c.el,
						{ y: 0 },
						{
							y: -c.digit * cell,
							duration: 1.3 + i * 0.12,
							ease: 'power3.inOut',
							delay: i * 0.05,
						},
					);
				});
			},
		});
	});
}

/* ---------- split-mode demo (機能セクション) ---------- */

function initSplitDemo(reduceMotion: boolean): void {
	const demo = document.querySelector<HTMLElement>('[data-split-demo]');
	if (!demo) return;

	const tabs = Array.from(demo.querySelectorAll<HTMLElement>('[data-split-tab]'));
	const indicator = demo.querySelector<HTMLElement>('[data-split-indicator]');
	const bars = Array.from(demo.querySelectorAll<HTMLElement>('[data-split-bar]')).map((el) => ({
		el,
		scales: JSON.parse(el.dataset.scales ?? '[]') as number[],
	}));
	const amounts = Array.from(demo.querySelectorAll<HTMLElement>('[data-split-amt]')).map((el) => ({
		el,
		values: JSON.parse(el.dataset.amounts ?? '[]') as string[],
	}));

	bars.forEach((b) => {
		b.el.style.transform = `scaleX(${b.scales[0]})`;
	});

	if (reduceMotion) return;

	let mode = 0;
	const setMode = (next: number) => {
		mode = next;
		tabs.forEach((t, i) => t.classList.toggle('active', i === mode));
		if (indicator) gsap.to(indicator, { xPercent: 100 * mode, duration: 0.55, ease: 'power3.inOut' });
		bars.forEach((b) => {
			b.el.style.transform = `scaleX(${b.scales[mode]})`;
		});
		amounts.forEach((a) => {
			gsap
				.timeline()
				.to(a.el, { opacity: 0, y: -6, duration: 0.18, ease: 'power1.in' })
				.add(() => {
					a.el.textContent = a.values[mode];
				})
				.to(a.el, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' });
		});
	};

	let timer: number | undefined;
	let kickoff: number | undefined;
	ScrollTrigger.create({
		trigger: demo,
		start: 'top 85%',
		end: 'bottom top',
		onToggle: (self) => {
			if (self.isActive) {
				// setInterval の初回発火(2.4秒後)を待つと止まって見えるので、まず0.7秒で1回切り替える
				if (kickoff === undefined && timer === undefined) {
					kickoff = window.setTimeout(() => {
						kickoff = undefined;
						setMode((mode + 1) % 3);
						timer = window.setInterval(() => setMode((mode + 1) % 3), 2400);
					}, 700);
				}
			} else {
				window.clearTimeout(kickoff);
				window.clearInterval(timer);
				kickoff = undefined;
				timer = undefined;
			}
		},
	});
}

/* ---------- レシートスキャンのデモ（機能セクションの先頭） ----------
   1. 読み取りの光が上から下へ走り、通った行がはっきりする（AI のバッジが光る）
   2. 品目ごとに割り当てた人のアイコンが順に付く
   3. 一人ひとりの金額が出る → しばらく見せて、薄い状態に戻してくり返す
   画面に入っているあいだだけ動かす */
function initScanDemo(reduceMotion: boolean): void {
	const demo = document.querySelector<HTMLElement>('[data-scan-demo]');
	if (!demo) return;
	const paper = demo.querySelector<HTMLElement>('.lpf-receipt-paper');
	const beam = demo.querySelector<HTMLElement>('[data-scan-beam]');
	const ai = demo.querySelector<HTMLElement>('[data-scan-ai]');
	const lines = Array.from(demo.querySelectorAll<HTMLElement>('[data-scan-line]'));
	const chips = Array.from(demo.querySelectorAll<HTMLElement>('[data-scan-who]'));
	const split = demo.querySelector<HTMLElement>('[data-scan-split]');
	if (!paper || !beam || !ai || !split) return;

	// 動きを減らす設定では、読み取りと割り当てが終わった状態だけを見せる
	if (reduceMotion) return;

	const reset = () => {
		gsap.set(lines, { opacity: 0.18 });
		gsap.set(chips, { opacity: 0, scale: 0.4 });
		gsap.set(split, { opacity: 0, y: 8 });
		gsap.set(beam, { opacity: 0, top: 0 });
		gsap.set(ai, { opacity: 0, scale: 0.8 });
	};
	reset();

	const SWEEP = 1.5;
	const tl = gsap.timeline({ paused: true, repeat: -1, repeatDelay: 0.4, onRepeat: reset });
	tl.to(ai, { opacity: 1, scale: 1, duration: 0.3, ease: 'back.out(2)' }, 0.2)
		.to(beam, { opacity: 1, duration: 0.2 }, 0.3)
		.fromTo(beam, { top: 0 }, { top: () => paper.offsetHeight, duration: SWEEP, ease: 'power1.inOut' }, 0.3);
	// 光が通るのに合わせて行をはっきりさせる
	lines.forEach((line) => {
		const at = 0.3 + SWEEP * ((line.offsetTop + line.offsetHeight / 2) / Math.max(paper.offsetHeight, 1));
		tl.to(line, { opacity: 1, duration: 0.25, ease: 'power1.out' }, at);
	});
	tl.to(beam, { opacity: 0, duration: 0.25 }, 0.3 + SWEEP)
		.to(ai, { opacity: 0, scale: 0.8, duration: 0.3 }, 0.3 + SWEEP + 0.1)
		.to(chips, { opacity: 1, scale: 1, duration: 0.35, ease: 'back.out(2.2)', stagger: 0.38 }, 0.3 + SWEEP + 0.35)
		.to(split, { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' }, '+=0.35')
		// 結果をしっかり見せてから、薄い状態へ戻す
		.to([...chips, split], { opacity: 0, duration: 0.4 }, '+=2.8')
		.to(lines, { opacity: 0.18, duration: 0.4 }, '<');

	ScrollTrigger.create({
		trigger: demo,
		start: 'top 85%',
		end: 'bottom top',
		onToggle: (self) => (self.isActive ? tl.play() : tl.pause()),
	});
}

/* ---------- settle check draw-in (機能セクション) ---------- */

/* ---------- レビューの評価ブロック（星の連続塗り + 月桂樹の出現） ---------- */

function initReviewsScore(): void {
	const score = document.querySelector<HTMLElement>('.lp-reviews-score');
	if (!score) return;

	const stars = gsap.utils.toArray<SVGSVGElement>('.col .stars svg', score);
	const leaves = gsap.utils.toArray<SVGPathElement>('.laurel path[transform]', score);
	const stems = gsap.utils.toArray<SVGPathElement>('.laurel path[fill="none"]', score);

	// 初期状態
	gsap.set(stars, { scale: 0.3, opacity: 0, transformOrigin: '50% 50%' });
	gsap.set(leaves, { scale: 0, opacity: 0, transformOrigin: '50% 50%' });
	stems.forEach((stem) => {
		const len = stem.getTotalLength();
		stem.style.strokeDasharray = String(len);
		stem.style.strokeDashoffset = String(len);
	});

	const tl = gsap.timeline({
		scrollTrigger: { trigger: score, start: 'top 78%', once: true },
	});

	// 茎が下から上へ描画
	tl.to(stems, { strokeDashoffset: 0, duration: 0.7, ease: 'power2.out' }, 0);
	// 葉が下から順にポップ（左右同時）
	const half = leaves.length / 2;
	tl.to(leaves.slice(0, half), { scale: 1, opacity: 1, duration: 0.3, ease: 'back.out(2)', stagger: 0.035 }, 0.05);
	tl.to(leaves.slice(half), { scale: 1, opacity: 1, duration: 0.3, ease: 'back.out(2)', stagger: 0.035 }, 0.05);
	// 星が1つずつ高速で塗られていく
	tl.to(
		stars,
		{ scale: 1, opacity: 1, duration: 0.3, ease: 'back.out(2.6)', stagger: 0.09 },
		0.2,
	);
}

function initSettleChecks(): void {
	document.querySelectorAll<SVGSVGElement>('.lpf-settle-row .check').forEach((svg, i) => {
		const shapes = Array.from(
			svg.querySelectorAll<SVGGeometryElement>('[data-check-circle], [data-check-mark]'),
		);
		shapes.forEach((shape) => {
			const len = shape.getTotalLength();
			shape.style.strokeDasharray = String(len);
			shape.style.strokeDashoffset = String(len);
		});
		gsap.to(shapes, {
			strokeDashoffset: 0,
			duration: 0.9,
			ease: 'power2.out',
			stagger: 0.18,
			delay: i * 0.3,
			scrollTrigger: {
				trigger: svg.closest('.lpf-card'),
				start: 'top 80%',
				toggleActions: 'play none none none',
			},
		});
	});
}

/* ---------- CTA背面アイコン: フッター裏から半回転しながら定位置へ ---------- */

function initCtaIcon(): void {
	const icon = document.querySelector<HTMLElement>('.lp-cta-bg-icon');
	const section = document.querySelector<HTMLElement>('.lp-cta');
	if (!icon || !section) return;

	// CSSフォールバックの rotate を無効化し、回転はGSAPが一元管理する
	icon.style.rotate = '0deg';

	gsap.fromTo(
		icon,
		{ y: 900, rotation: -102 },
		{
			y: 0,
			rotation: -12,
			ease: 'none',
			scrollTrigger: {
				trigger: section,
				// セクションが見え始める少し前から動き出す
				start: 'top bottom+=250',
				end: 'bottom bottom',
				scrub: 0.6,
			},
		},
	);
}

/* ---------- 磁石ボタン（デスクトップ） ---------- */

function initMagnetic(): void {
	if (!window.matchMedia('(pointer: fine) and (min-width: 901px)').matches) return;

	document.querySelectorAll<HTMLElement>('.lp-btn').forEach((btn) => {
		// CSSのtransform transitionとGSAPの競合を避ける
		btn.style.transition = 'box-shadow 0.35s var(--lp-ease), background 0.35s var(--lp-ease)';
		const toX = gsap.quickTo(btn, 'x', { duration: 0.4, ease: 'power3.out' });
		const toY = gsap.quickTo(btn, 'y', { duration: 0.4, ease: 'power3.out' });

		btn.addEventListener('mousemove', (e) => {
			const rect = btn.getBoundingClientRect();
			toX((e.clientX - rect.left - rect.width / 2) * 0.28);
			toY((e.clientY - rect.top - rect.height / 2) * 0.32);
		});
		btn.addEventListener('mouseleave', () => {
			toX(0);
			toY(0);
		});
	});
}
