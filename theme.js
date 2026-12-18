/* Lucid: shared album backdrop and refractive search and player controls. */
(function () {
	const playerBarSelector = '[data-testid="now-playing-bar"], .main-nowPlayingBar-nowPlayingBar';
	const playerSurfaceSelector = '[data-testid="desktop-next-now-playing-bar"], '
		+ '[data-testid="now-playing-bar"] .dhrE1Mg11rVzWEJ5Xy84, .main-nowPlayingBar-nowPlayingBar';
	const root = document.documentElement;

	function normalizeArt(url) {
		if (typeof url !== "string") return "";
		const value = url.trim();
		const imageUri = /^spotify:image:([a-f0-9]+)$/i.exec(value);
		if (imageUri) return `https://i.scdn.co/image/${imageUri[1]}`;
		return /^https?:\/\//i.test(value) ? value : "";
	}

	function artFromState(state) {
		const metadata = state?.item?.metadata;
		if (!metadata) return "";
		return normalizeArt(metadata.image_large_url) || normalizeArt(metadata.image_xlarge_url) || normalizeArt(metadata.image_url);
	}

	function coverInPlayerBar() {
		const bar = document.querySelector(playerBarSelector);
		return bar?.querySelector('[data-testid="cover-art-button"] img') || bar?.querySelector("img");
	}

	function artFromCover(image) {
		return normalizeArt(image?.currentSrc || image?.src);
	}

	function createScene() {
		const scene = document.createElement("div");
		scene.className = "lucid-scene";
		for (let slot = 0; slot < 2; slot++) {
			const layer = document.createElement("div");
			layer.className = "lucid-art-layer";
			layer.dataset.lucidSlot = slot;
			scene.append(layer);
		}
		return scene;
	}

	function svgElement(name, attributes) {
		const element = document.createElementNS("http://www.w3.org/2000/svg", name);
		for (const [attribute, value] of Object.entries(attributes)) element.setAttribute(attribute, value);
		return element;
	}

	function paintDisplacementMap(canvas, context, width, height) {
		const columns = Math.min(Math.ceil(width / 2), 640);
		const rows = Math.min(Math.ceil(height / 2), 64);
		canvas.width = columns;
		canvas.height = rows;
		const pixels = context.createImageData(columns, rows);
		const radius = Math.min(width, height) / 2;
		const straightX = width / 2 - radius;
		const straightY = height / 2 - radius;
		const bevel = Math.min(23, radius * 0.68);

		// Red and green encode how far each rim pixel samples toward the center.
		// The flat interior samples in place and the rounded rim stays inside the lens.
		for (let row = 0; row < rows; row++) {
			const y = (row + 0.5) * height / rows - height / 2;
			const dy = Math.sign(y) * Math.max(0, Math.abs(y) - straightY);
			for (let column = 0; column < columns; column++) {
				const x = (column + 0.5) * width / columns - width / 2;
				const dx = Math.sign(x) * Math.max(0, Math.abs(x) - straightX);
				const length = Math.hypot(dx, dy);
				const inset = Math.max(0, radius - length);
				const strength = 116 * Math.max(0, 1 - inset / bevel) ** 1.6;
				const offset = (row * columns + column) * 4;
				pixels.data[offset] = 128 - dx / (length || 1) * strength;
				pixels.data[offset + 1] = 128 - dy / (length || 1) * strength;
				pixels.data[offset + 3] = 255;
			}
		}

		context.putImageData(pixels, 0, 0);
		return canvas.toDataURL();
	}

	function attachLens(surface, name, observer, reduceMotion) {
		const canvas = document.createElement("canvas");
		const context = canvas.getContext("2d");
		if (!context) return null;

		const filterId = `lucid-refraction-${name}`;
		const filter = svgElement("filter", { id: filterId, x: "0%", y: "0%", width: "100%", height: "100%", "color-interpolation-filters": "sRGB" });
		const map = svgElement("feImage", { preserveAspectRatio: "none", result: "displacement" });
		const displacement = svgElement("feDisplacementMap", {
			in: "SourceGraphic", in2: "displacement", scale: name === "player" ? 48 : 32,
			xChannelSelector: "R", yChannelSelector: "G",
		});
		filter.append(map, displacement);
		const definitions = svgElement("svg", { width: "0", height: "0", class: "lucid-optics-defs" });
		definitions.append(filter);

		const optics = document.createElement("div");
		optics.className = "lucid-optics";
		optics.hidden = true;
		optics.setAttribute("aria-hidden", "true");
		const refraction = document.createElement("div");
		refraction.className = "lucid-refraction";
		const scene = createScene();
		refraction.append(scene);
		optics.append(definitions, refraction);
		surface.dataset.lucidGlass = name;
		surface.append(optics);
		observer.observe(surface);

		let rect;
		let width = 0;
		let height = 0;
		let glintFrame = 0;
		let glintX;
		let glintY;

		function followPointer(event) {
			if (!rect || reduceMotion.matches || event.pointerType === "touch") return;
			glintX = event.clientX - rect.left;
			glintY = event.clientY - rect.top;
			if (glintFrame) return;
			glintFrame = requestAnimationFrame(() => {
				glintFrame = 0;
				optics.style.setProperty("--lucid-glint-x", `${glintX}px`);
				optics.style.setProperty("--lucid-glint-y", `${glintY}px`);
			});
		}

		function resetGlint() {
			cancelAnimationFrame(glintFrame);
			glintFrame = 0;
			optics.style.removeProperty("--lucid-glint-x");
			optics.style.removeProperty("--lucid-glint-y");
		}

		surface.addEventListener("pointermove", followPointer, { passive: true });
		surface.addEventListener("pointerleave", resetGlint);
		reduceMotion.addEventListener("change", resetGlint);

		return {
			surface,
			optics,
			align() {
				rect = surface.getBoundingClientRect();
				const nextWidth = Math.round(rect.width);
				const nextHeight = Math.round(rect.height);
				optics.hidden = nextWidth < 28 || nextHeight < 20;
				if (optics.hidden) return;
				scene.style.left = `${-rect.left}px`;
				scene.style.top = `${-rect.top}px`;
				if (width === nextWidth && height === nextHeight) return;
				width = nextWidth;
				height = nextHeight;
				map.setAttribute("width", width);
				map.setAttribute("height", height);
				map.setAttribute("href", paintDisplacementMap(canvas, context, width, height));
				refraction.style.filter = `url(#${filterId})`;
			},
			detach() {
				observer.unobserve(surface);
				surface.removeEventListener("pointermove", followPointer);
				surface.removeEventListener("pointerleave", resetGlint);
				reduceMotion.removeEventListener("change", resetGlint);
				resetGlint();
				delete surface.dataset.lucidGlass;
				optics.remove();
			},
		};
	}

	function mountGlass() {
		if (typeof ResizeObserver !== "function") return;
		const reduceTransparency = matchMedia("(prefers-reduced-transparency: reduce)");
		const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
		const lenses = new Map();
		let frame = 0;
		const sizes = new ResizeObserver(schedule);

		function update() {
			const surfaces = reduceTransparency.matches ? {} : {
				player: document.querySelector(playerSurfaceSelector),
				search: document.querySelector("#global-nav-bar input[data-top-bar-search]")?.parentElement,
			};
			for (const [name, lens] of lenses) {
				if (lens.surface === surfaces[name] && lens.optics.isConnected) continue;
				lens.detach();
				lenses.delete(name);
			}
			for (const [name, surface] of Object.entries(surfaces)) {
				if (!surface) continue;
				const lens = lenses.get(name) || attachLens(surface, name, sizes, reduceMotion);
				if (!lens) continue;
				lenses.set(name, lens);
				lens.align();
			}
		}

		function schedule() {
			if (frame) return;
			frame = requestAnimationFrame(() => {
				frame = 0;
				update();
			});
		}

		const app = document.getElementById("main") || document.body;
		new MutationObserver(() => {
			if (reduceTransparency.matches) return;
			if (lenses.size < 2 || [...lenses.values()].some((lens) => !lens.optics.isConnected)) schedule();
		}).observe(app, { childList: true, subtree: true });
		window.addEventListener("resize", schedule);
		reduceTransparency.addEventListener("change", schedule);
		update();
	}

	function init() {
		if (document.getElementById("lucid-art-bg")) return;

		const backdrop = document.createElement("div");
		backdrop.id = "lucid-art-bg";
		backdrop.setAttribute("aria-hidden", "true");
		backdrop.append(createScene());
		const main = document.getElementById("main");
		if (main) main.before(backdrop);
		else document.body.prepend(backdrop);

		let artSlot = 1;
		let visibleArt = "";
		let requestedArt = "";
		let requestId = 0;
		let observedCover = "";
		let activeLyric = null;

		// Sample the cover for the cinema palette: dominant colour
		// (darkened into a two-stop gradient) + most vibrant accent.
		// i.scdn.co sends ACAO: *, so canvas sampling is safe; any
		// failure leaves the stock cinema colour vars in charge.
		function extractPalette(image) {
			try {
				const canvas = document.createElement("canvas");
				canvas.width = canvas.height = 40;
				const ctx = canvas.getContext("2d", { willReadFrequently: true });
				ctx.drawImage(image, 0, 0, 40, 40);
				const data = ctx.getImageData(0, 0, 40, 40).data;
				const buckets = new Map();
				for (let i = 0; i < data.length; i += 16) {
					if (data[i + 3] < 250) continue;
					const r = data[i];
					const g = data[i + 1];
					const b = data[i + 2];
					const key = `${r >> 5},${g >> 5},${b >> 5}`;
					const max = Math.max(r, g, b) / 255;
					const sat = max === 0 ? 0 : (max - Math.min(r, g, b) / 255) / max;
					const bucket = buckets.get(key) || { n: 0, r: 0, g: 0, b: 0, sat: 0 };
					bucket.n += 1;
					bucket.r += r;
					bucket.g += g;
					bucket.b += b;
					bucket.sat += sat;
					buckets.set(key, bucket);
				}
				const ranked = [...buckets.values()]
					.map((e) => ({ r: e.r / e.n, g: e.g / e.n, b: e.b / e.n, n: e.n, sat: e.sat / e.n }))
					.sort((a, b) => b.n * (0.35 + b.sat) - a.n * (0.35 + a.sat));
				// Dark covers are mostly black pixels; prefer the first
				// ranked bucket with real luminance so the gradient
				// carries album colour instead of near-black.
				const luminance = (c) => (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255;
				const dominant = ranked.find((c) => luminance(c) > 0.06) || ranked[0];
				if (!dominant) return;
				// Accent only tints the glow: require a mid-light vibrant
				// bucket, otherwise fall back to the CSS white default.
				const vibrant = ranked
					.filter((c) => c.sat > 0.3 && luminance(c) > 0.25 && luminance(c) < 0.9)
					.sort((a, b) => b.sat - a.sat);
				const darkened = (c, f) => `rgb(${Math.round(c.r * f)}, ${Math.round(c.g * f)}, ${Math.round(c.b * f)})`;
				root.style.setProperty("--lucid-cinema-from", darkened(dominant, 0.38));
				root.style.setProperty("--lucid-cinema-to", darkened(dominant, 0.2));
				if (vibrant[0]) {
					const accent = vibrant[0];
					root.style.setProperty("--lyrics-accent", `rgb(${Math.round(accent.r)}, ${Math.round(accent.g)}, ${Math.round(accent.b)})`);
				} else {
					root.style.removeProperty("--lyrics-accent");
				}
			} catch {
				// Tainted canvas or unreadable cover: keep stock vars.
			}
		}

		function setArt(url) {
			if (url === requestedArt) return;
			requestedArt = url;
			const id = ++requestId;
			if (!url) {
				delete root.dataset.lucidCover;
				root.style.removeProperty("--lucid-cinema-from");
				root.style.removeProperty("--lucid-cinema-to");
				root.style.removeProperty("--lyrics-accent");
				visibleArt = "";
				return;
			}
			if (url === visibleArt) return;

			const image = new Image();
			image.crossOrigin = "anonymous";
			image.onload = () => {
				if (id !== requestId) return;
				artSlot = 1 - artSlot;
				root.style.setProperty(`--lucid-cover-${artSlot}`, `url(${JSON.stringify(url)})`);
				root.dataset.lucidCover = artSlot;
				visibleArt = url;
				extractPalette(image);
			};
			image.onerror = () => {
				if (id !== requestId) return;
				const cover = artFromCover(coverInPlayerBar());
				setArt(cover === url ? "" : cover);
			};
			image.src = url;
		}

		function syncPlayer(state) {
			observedCover = artFromCover(coverInPlayerBar());
			if (state?.item === null) setArt("");
			else setArt(artFromState(state) || observedCover);
		}

		function wirePlayer() {
			const player = window.Spicetify?.Player;
			if (typeof player?.addEventListener !== "function") return false;
			syncPlayer(player.data);
			player.addEventListener("songchange", (event) => syncPlayer(event?.data ?? player.data));
			return true;
		}

		// A new, loaded thumbnail also covers updates without a songchange.
		document.addEventListener("load", (event) => {
			const image = event.target;
			if (!(image instanceof HTMLImageElement) || !image.closest(playerBarSelector) || image !== coverInPlayerBar()) return;
			const cover = artFromCover(image);
			if (!cover || cover === observedCover) return;
			observedCover = cover;
			setArt(cover);
		}, true);

		if (!wirePlayer()) {
			syncPlayer();
			let attempts = 0;
			const poll = setInterval(() => {
				if (wirePlayer() || ++attempts >= 50) clearInterval(poll);
			}, 200);
		}

		let activeWrap = null;

		// The translation extension caches some tracks with the original
		// line prepended ("original|translation"); its ::after then shows
		// both. Strip that prefix from cache entries and live attrs.
		function cleanTranslationCache() {
			try {
				for (let i = 0; i < localStorage.length; i++) {
					const key = localStorage.key(i);
					if (!key?.startsWith("lyricsTranslate:cache:")) continue;
					const data = JSON.parse(localStorage.getItem(key));
					if (!Array.isArray(data?.t)) continue;
					let changed = false;
					data.t = data.t.map((entry) => {
						if (typeof entry !== "string" || !entry.includes("|")) return entry;
						changed = true;
						return entry.slice(entry.lastIndexOf("|") + 1).trim();
					});
					if (changed) localStorage.setItem(key, JSON.stringify(data));
				}
			} catch {
				// Cache shape changed; display-layer cleanup still applies.
			}
		}

		function cleanTranslationAttrs() {
			for (const el of document.querySelectorAll("[data-lt-tr]")) {
				const value = el.getAttribute("data-lt-tr") || "";
				const cut = value.lastIndexOf("|");
				if (cut > 0 && value.slice(0, cut).trim() === (el.textContent || "").trim()) {
					el.setAttribute("data-lt-tr", value.slice(cut + 1).trim());
				}
			}
		}

		cleanTranslationCache();

		// Current builds render cinema in .Root__cinema-view; pre-dwp builds
		// mount it in the right-panel container .BKBhMtk7_HSsKiFLJtC_. Each has
		// its own line wrapper/text classes.
		const cinemaModes = [
			{
				container: ".Root__cinema-view",
				wrap: ".J4_kkGYm5hjbZlztykxr",
				active: ".SOT5gG00YqnGQ4uR7PwQ",
				lyric: ".lyrics-lyricsContent-text, .tTJvSBNfeQLp4kyD7ULO",
			},
			{
				container: ".BKBhMtk7_HSsKiFLJtC_",
				wrap: ".MFEBmMwUCW5Qmg8VwGim",
				active: ".xp5WpqjB3u9hFHWKn2aE",
				lyric: ".tUO1WBVA3vpkKoCsTCU_",
			},
		];

		// A cinema container can stay mounted (and keep its rects) while the
		// view is collapsed behind other panes — only treat it as visible
		// when its own line column actually sits inside the viewport.
		function isOnScreen(el) {
			const r = el.getBoundingClientRect();
			return r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
		}

		function isCinemaVisible(container) {
			const view = container.getBoundingClientRect();
			if (view.width < 1 || view.height < 1 || view.bottom <= 0 || view.top >= innerHeight) return false;
			if (container.classList.contains("Root__cinema-view")) {
				// Current builds mount this overlay only while cinema is the
				// active page. A side-by-side or re-hosted right sidebar may
				// cover part of it, but the lyric column is still on screen.
				const wraps = [...container.querySelectorAll(".J4_kkGYm5hjbZlztykxr")];
				return wraps.length ? wraps.some((w) => isOnScreen(w)) : true;
			}
			// Pre-dwp builds mount the right panel for both cinema and the
			// expanded player; only the former paints lyric lines. An open
			// right sidebar overlapping the view means the panel is showing
			// Now Playing view instead, so treat it as non-cinema.
			const blocks = document.querySelector(".Root__right-sidebar.Root__right-sidebar-expanded, .Root__right-sidebar > .Root__right-sidebar-peek.Root__right-sidebar-expanded");
			if (blocks) {
				const br = blocks.getBoundingClientRect();
				const overlaps = br.left < view.right && br.right > view.left && br.top < view.bottom && br.bottom > view.top;
				if (overlaps && br.width > 0 && br.height > 0 && getComputedStyle(blocks).visibility !== "hidden") return false;
			}
			return true;
		}

		function visibleCinema() {
			for (const mode of cinemaModes) {
				const container = document.querySelector(mode.container);
				if (!container?.getClientRects().length) continue;
				if (!isCinemaVisible(container)) continue;
				const wraps = container.querySelectorAll(mode.wrap);
				if (!wraps.length) continue;
				return { mode, container, wraps };
			}
			return null;
		}

		function clearLyricMarks() {
			activeLyric?.classList.remove("lucid-line-active");
			activeLyric = null;
			for (const marked of document.querySelectorAll(".lucid-line-passed, .lucid-line-active")) {
				marked.classList.remove("lucid-line-passed", "lucid-line-active");
			}
			activeWrap = null;
		}

		function syncCinema() {
			cleanTranslationAttrs();
			const cinema = visibleCinema();
			const visible = Boolean(cinema);
			root.classList.toggle("lucid-cinema-on", visible);
			if (!visible) {
				if (activeWrap || document.querySelector(".lucid-line-passed, .lucid-line-active")) clearLyricMarks();
				return;
			}
			const { mode, container, wraps } = cinema;
			// Stock active class is the fast path; opacity scan is the fallback.
			// The lucid marks themselves stay on the wrappers (siblings of the
			// lyric text, not nested inside it).
			let currentWrap = container.querySelector(`${mode.wrap}${mode.active}`);
			if (!currentWrap) {
				for (const line of wraps) {
					if (Number(getComputedStyle(line).opacity) > 0.9) {
						currentWrap = line;
						break;
					}
				}
			}
			if (currentWrap === activeWrap) return;
			cleanTranslationCache();
			let before = Boolean(currentWrap);
			for (const line of wraps) {
				if (line === currentWrap) before = false;
				line.classList.toggle("lucid-line-passed", before);
				line.classList.toggle("lucid-line-active", line === currentWrap);
			}
			activeLyric = currentWrap || null;
			activeWrap = currentWrap;
		}

		syncCinema();
		setInterval(syncCinema, 250);
		mountGlass();
	}

	if (document.readyState === "loading") {
		document.addEventListener("DOMContentLoaded", init, { once: true });
	} else {
		init();
	}
})();
