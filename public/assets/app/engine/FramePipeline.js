export const MAN_FRAME_COUNT = 95;

function manFrameUrl(index) {
    // Bridge the release into the reaction without a third swing.
    if (index > 38 && index < 48)
        return `/assets/img/man/release_${index - 38}.webp`;
    const pose = String(Math.floor(index / 2)).padStart(2, '0');
    return `/assets/img/man/${index % 2 ? 'mid' : 'man'}_${pose}.webp`;
}
export const FIRE_FRAME_COUNT = 24; // 00..23
export const HORSE_FRAME_COUNT = 40; // 00..39
const HORSE_FRAME_URLS = [
    '/assets/aistudio/horse_00_51401794.webp',
    '/assets/aistudio/horse_01_6f4a6625.webp',
    '/assets/aistudio/horse_02_94e72466.webp',
    '/assets/aistudio/horse_03_c94784dc.webp',
    '/assets/aistudio/horse_04_8b3603cd.webp',
    '/assets/aistudio/horse_05_b36cdbc0.webp',
    '/assets/aistudio/horse_06_8252a235.webp',
    '/assets/aistudio/horse_07_e5622501.webp',
    '/assets/aistudio/horse_08_7f2fd92b.webp',
    '/assets/aistudio/horse_09_3f219fb6.webp',
    '/assets/aistudio/horse_10_02ada65e.webp',
    '/assets/aistudio/horse_11_5360068f.webp',
    '/assets/aistudio/horse_12_c8622eec.webp',
    '/assets/aistudio/horse_13_86ced25f.webp',
    '/assets/aistudio/horse_14_ad32e785.webp',
    '/assets/aistudio/horse_15_0d747562.webp',
    '/assets/aistudio/horse_16_66f1c02a.webp',
    '/assets/aistudio/horse_17_b3d127ae.webp',
    '/assets/aistudio/horse_18_cfa0b582.webp',
    '/assets/aistudio/horse_19_bdc10668.webp',
    '/assets/aistudio/horse_20_6fc0358a.webp',
    '/assets/aistudio/horse_21_8f9f927f.webp',
    '/assets/aistudio/horse_22_7e56802e.webp',
    '/assets/aistudio/horse_23_3ef43521.webp',
    '/assets/aistudio/horse_24_f5478389.webp',
    '/assets/aistudio/horse_25_9dfd51e5.webp',
    '/assets/aistudio/horse_26_fe632e6e.webp',
    '/assets/aistudio/horse_27_fa16f306.webp',
    '/assets/aistudio/horse_28_56747402.webp',
    '/assets/aistudio/horse_29_ec58d135.webp',
    '/assets/aistudio/horse_30_f7c8df4e.webp',
    '/assets/aistudio/horse_31_c8f0f42e.webp',
    '/assets/aistudio/horse_32_53d8f8b8.webp',
    '/assets/aistudio/horse_33_1059c726.webp',
    '/assets/aistudio/horse_34_41aa6bcc.webp',
    '/assets/aistudio/horse_35_98435dfc.webp',
    '/assets/aistudio/horse_36_ce6ea012.webp',
    '/assets/aistudio/horse_37_960d7251.webp',
    '/assets/aistudio/horse_38_a9c99d30.webp',
    '/assets/aistudio/horse_39_79ece66c.webp',
];
class SequenceStore {
    name;
    maxIndex;
    maxCacheSize;
    urlFor;
    cache = new Map();
    inFlight = new Set();
    pendingResolvers = new Map();
    lastAvailableFrame = null;
    lastAvailableIndex = 0;
    constructor(name, maxIndex, maxCacheSize, urlFor) {
        this.name = name;
        this.maxIndex = maxIndex;
        this.maxCacheSize = maxCacheSize;
        this.urlFor = urlFor;
    }
}
export class FramePipeline {
    worker;
    stores;
    queue = [];
    totalInFlight = 0;
    maxConcurrent;
    requestCounter = 0;
    constructor(isMobile) {
        this.maxConcurrent = isMobile ? 4 : 6;
        this.stores = {
            man: new SequenceStore('man', MAN_FRAME_COUNT - 1, isMobile ? 28 : 48, manFrameUrl),
            fire: new SequenceStore('fire', FIRE_FRAME_COUNT - 1, 24, (idx) => `/assets/img/fire/fire_${String(idx).padStart(2, '0')}.webp`),
            horse: new SequenceStore('horse', HORSE_FRAME_COUNT - 1, HORSE_FRAME_COUNT, (idx) => HORSE_FRAME_URLS[Math.max(0, Math.min(HORSE_FRAME_COUNT - 1, idx))]),
        };
        this.worker = new Worker(new URL('../workers/frameDecoder.worker.js', import.meta.url), { type: 'module' });
        this.worker.onmessage = this.handleWorkerMessage;
        this.worker.onerror = () => {
            for (const store of Object.values(this.stores)) {
                for (const callbacks of store.pendingResolvers.values()) {
                    for (const resolve of callbacks) resolve(null);
                }
                store.pendingResolvers.clear();
            }
        };
    }
    handleWorkerMessage = (event) => {
        const { key, bitmap } = event.data;
        const [seqRaw, idxRaw] = key.split(':');
        const seq = seqRaw;
        const index = Number(idxRaw);
        const store = this.stores[seq];
        if (!store)
            return;
        store.inFlight.delete(index);
        this.totalInFlight = Math.max(0, this.totalInFlight - 1);
        if (bitmap) {
            const prev = store.cache.get(index);
            if (prev && prev !== bitmap) {
                prev.close();
            }
            store.cache.set(index, bitmap);
            store.lastAvailableFrame = bitmap;
            store.lastAvailableIndex = index;
            const waiters = store.pendingResolvers.get(index);
            if (waiters) {
                for (const resolve of waiters)
                    resolve(bitmap);
                store.pendingResolvers.delete(index);
            }
        }
        else {
            const waiters = store.pendingResolvers.get(index);
            if (waiters) {
                for (const resolve of waiters)
                    resolve(null);
                store.pendingResolvers.delete(index);
            }
        }
        this.pumpQueue();
    };
    pumpQueue() {
        while (this.totalInFlight < this.maxConcurrent && this.queue.length > 0) {
            const item = this.queue.shift();
            const store = this.stores[item.seq];
            if (store.cache.has(item.index) || store.inFlight.has(item.index))
                continue;
            store.inFlight.add(item.index);
            this.totalInFlight++;
            this.worker.postMessage({
                id: ++this.requestCounter,
                key: `${item.seq}:${item.index}`,
                url: store.urlFor(item.index),
            });
        }
    }
    enqueue(seq, index, highPriority = false) {
        const store = this.stores[seq];
        const clamped = Math.max(0, Math.min(store.maxIndex, Math.round(index)));
        if (store.cache.has(clamped) || store.inFlight.has(clamped))
            return;
        const existingPos = this.queue.findIndex((q) => q.seq === seq && q.index === clamped);
        if (existingPos !== -1) {
            if (highPriority) {
                this.queue.splice(existingPos, 1);
                this.queue.unshift({ seq, index: clamped });
            }
            return;
        }
        if (highPriority) {
            this.queue.unshift({ seq, index: clamped });
        }
        else {
            this.queue.push({ seq, index: clamped });
        }
        this.pumpQueue();
    }
    loadFramePromise(seq, index) {
        const store = this.stores[seq];
        const clamped = Math.max(0, Math.min(store.maxIndex, Math.round(index)));
        const cached = store.cache.get(clamped);
        if (cached)
            return Promise.resolve(cached);
        return new Promise((resolve) => {
            const list = store.pendingResolvers.get(clamped) ?? [];
            list.push(resolve);
            store.pendingResolvers.set(clamped, list);
            this.enqueue(seq, clamped, true);
        });
    }
    async preloadInitial() {
        // Decode a usable frame per sequence in parallel with scenery. Prefetch the
        // remaining poses without gating first paint or delaying a seek.
        const frames = await Promise.all([
            this.loadFramePromise('man', 0), this.loadFramePromise('man', MAN_FRAME_COUNT - 1),
            this.loadFramePromise('fire', 0)
        ]);
        if (frames.some(frame => !frame)) throw new Error('Unable to decode the opening frames');
        for (let i = 4; i < MAN_FRAME_COUNT; i += 4) this.enqueue('man', i);
        for (let i = 1; i < FIRE_FRAME_COUNT; i++) this.enqueue('fire', i);
    }
    async preloadHorse() {
        if (!await this.loadFramePromise('horse', 18)) throw new Error('Horse frame unavailable');
        for (let i = 0; i < HORSE_FRAME_COUNT; i += 3) this.enqueue('horse', i);
    }
    getFrame(seq, targetIndex, scrollDirection) {
        const store = this.stores[seq];
        const clamped = Math.max(0, Math.min(store.maxIndex, Math.round(targetIndex)));
        const dir = scrollDirection < 0 ? -1 : 1;
        if (this.totalInFlight < this.maxConcurrent) this.enqueue(seq, clamped, true);
        for (let step = 10; step >= 1; step--) {
            this.enqueue(seq, clamped + dir * step, step <= 3);
        }
        for (let step = 1; step <= 4; step++) {
            this.enqueue(seq, clamped - dir * step, false);
        }
        this.enqueue(seq, clamped, true);
        this.evictDistant(store, clamped);
        const exact = store.cache.get(clamped);
        if (exact) {
            store.lastAvailableFrame = exact;
            store.lastAvailableIndex = clamped;
            return { bitmap: exact, index: clamped };
        }
        let bestBmp = store.lastAvailableFrame;
        let bestDist = Infinity;
        let bestIdx = store.lastAvailableIndex;
        for (const [idx, bmp] of store.cache.entries()) {
            const dist = Math.abs(idx - clamped);
            if (dist < bestDist) {
                bestDist = dist;
                bestBmp = bmp;
                bestIdx = idx;
            }
        }
        return { bitmap: bestBmp, index: bestIdx };
    }
    evictDistant(store, centerIndex) {
        if (store.cache.size <= store.maxCacheSize)
            return;
        const entries = Array.from(store.cache.keys())
            .map((idx) => ({ idx, dist: Math.abs(idx - centerIndex) }))
            .sort((a, b) => b.dist - a.dist);
        const removeCount = store.cache.size - store.maxCacheSize;
        for (let i = 0; i < removeCount; i++) {
            const target = entries[i].idx;
            if (target === 0 || target === store.maxIndex)
                continue;
            const bmp = store.cache.get(target);
            if (bmp) {
                bmp.close();
                store.cache.delete(target);
            }
        }
    }
    dispose() {
        this.worker.terminate();
        for (const store of Object.values(this.stores)) {
            for (const bmp of store.cache.values()) {
                bmp.close();
            }
            store.cache.clear();
        }
    }
}
