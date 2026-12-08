// The endless scrolling city: street, sidewalk props, the hand-drawn feature
// buildings (randomly shuffled), and several rows of generic 3D buildings behind
// them so the perspective camera gives real parallax.
import * as THREE from 'three';
import { toon, noOutline, G, S, B, Cy, Co, shade, addOutlines } from './toon.js';
import { skyTex, roadTex, sidewalkTex, facadeTex, FACADE_COUNT, glowTex } from './textures.js';
import { buildStreetLamp, buildMailbox, buildHydrant, buildTree, buildBench } from './models.js';

export const GROUND_Y = -420;      // world y of the street the characters stand on
const SIDEWALK_Y = GROUND_Y + 10;

export const FEATURE_TILES = [
    { id: 'gym', src: 'assets/buildings/gym.png' },
    { id: 'uthoff', src: 'assets/buildings/uthoff.png' },
    { id: 'koppies_diner', src: 'assets/buildings/koppies_diner.png' }, // keeps the truck beside the diner
    { id: 'church', src: 'assets/buildings/church.png' },
    { id: 'megs', src: 'assets/buildings/megs.png' },                   // keeps Mocha Matt's in Meg's lot
];
const TILE_SCALE = 1.3;

function rand(a, b) { return a + Math.random() * (b - a); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

// Analyse a cut-out tile so the 3D "body" behind the art never pokes above its silhouette.
function analyseTile(img) {
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const W = c.width, H = c.height;
    const d = ctx.getImageData(0, 0, W, H).data;
    // height of solid art in each column
    const colH = new Array(W).fill(0);
    for (let x = 0; x < W; x++) {
        let y = 0;
        while (y < H && d[(y * W + x) * 4 + 3] < 128) y++;
        colH[x] = H - y;
    }
    // longest run of tall columns = the main building mass
    let best = [0, W - 1], cur = -1;
    for (let x = 0; x <= W; x++) {
        const tall = x < W && colH[x] >= H * 0.45;
        if (tall && cur < 0) cur = x;
        if (!tall && cur >= 0) { if (x - 1 - cur > best[1] - best[0] || best[1] - best[0] === W - 1) best = [cur, x - 1]; cur = -1; }
    }
    const inset = Math.floor((best[1] - best[0]) * 0.03);
    const x0 = best[0] + inset, x1 = best[1] - inset;
    let minTop = H;
    for (let x = x0; x <= x1; x++) minTop = Math.min(minTop, colH[x]);
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = Math.floor(H * 0.45); y < H * 0.9; y += 3) {
        for (let x = x0; x < x0 + (x1 - x0) * 0.08; x += 2) {
            const i = (y * W + x) * 4;
            if (d[i + 3] > 200) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
        }
    }
    const col = n ? new THREE.Color(r / n / 255, g / n / 255, b / n / 255) : new THREE.Color(0xD9846E);
    col.convertSRGBToLinear();
    return { bodyH: Math.max(0.2, minTop / H - 0.03), bodyX0: x0 / W, bodyX1: x1 / W, side: col };
}

export class World {
    constructor(scene, camera) {
        this.scene = scene;
        this.camera = camera;
        this.root = G(scene);
        this.theme = 'day';
        this.themeMats = [];   // materials that change with day/night
        this.rows = [];
        this.tileInfo = {};
        this.lastTiles = [];
        this.lamps = [];
        this.SW = 1600;
        this.buildGround();
        this.buildSky();
        this.lights();
    }

    async load() {
        const loader = new THREE.TextureLoader();
        await Promise.all(FEATURE_TILES.map(t => new Promise((res) => {
            loader.load(t.src, (tex) => {
                tex.colorSpace = THREE.SRGBColorSpace;
                tex.anisotropy = 4;
                const info = analyseTile(tex.image);
                this.tileInfo[t.id] = { tex, w: tex.image.width * TILE_SCALE, h: tex.image.height * TILE_SCALE, ...info };
                res();
            }, undefined, () => res());
        })));
        this.buildRows();
    }

    lights() {
        this.amb = new THREE.AmbientLight(0xffffff, 1.0);
        this.hemi = new THREE.HemisphereLight(0xFFF3DA, 0xC98C74, 0.8);
        this.sun = new THREE.DirectionalLight(0xFFF1D8, 2.2);
        this.sun.position.set(-400, 900, 1000);
        this.scene.add(this.amb, this.hemi, this.sun);
    }

    buildSky() {
        this.scene.background = skyTex('day');
        this.scene.fog = new THREE.Fog(0xEDE3C0, 2600, 9500);
        // clouds
        this.clouds = G(this.root);
        const cm = toon(0xF4ECCE);
        this.themeMats.push({ mat: cm, day: 0xF4ECCE, night: 0x4A4E78 });
        for (let i = 0; i < 9; i++) {
            const c = G(this.clouds, rand(-5000, 5000), rand(500, 1300), rand(-5200, -4200));
            const n = 3 + Math.floor(Math.random() * 3);
            for (let j = 0; j < n; j++) S(c, cm, rand(90, 160), rand(60, 90), 60, j * 120 - n * 60, rand(-10, 30), 0);
            c.userData.speed = rand(0.15, 0.4);
            addOutlines(c);
        }
        // night sky
        this.nightSky = G(this.root);
        const starGeo = new THREE.BufferGeometry();
        const pts = [];
        for (let i = 0; i < 400; i++) pts.push(rand(-9000, 9000), rand(-200, 4200), -7000);
        starGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
        const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xFFF6D8, size: 7, sizeAttenuation: false, fog: false }));
        this.nightSky.add(stars);
        const moon = new THREE.Mesh(new THREE.SphereGeometry(170, 24, 16), noOutline(new THREE.MeshBasicMaterial({ color: 0xFFF1C8, fog: false })));
        moon.position.set(1800, 1900, -6500);
        this.nightSky.add(moon);
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(255,240,200,0.6)'), fog: false, depthWrite: false }));
        halo.scale.set(900, 900, 1); halo.position.copy(moon.position).add(new THREE.Vector3(0, 0, -10));
        this.nightSky.add(halo);
        this.nightSky.visible = false;
    }

    buildGround() {
        // road
        const rt = roadTex();
        rt.repeat.set(9000 / 420, 1);
        const roadMat = toon(0xffffff, { map: rt, unique: true });
        noOutline(roadMat);
        this.roadMat = roadMat;
        this.themeMats.push({ mat: roadMat, day: 0xffffff, night: 0x6A6890 });
        const road = new THREE.Mesh(new THREE.PlaneGeometry(9000, 560), roadMat);
        road.rotation.x = -Math.PI / 2;
        road.position.set(0, GROUND_Y, 20);
        this.root.add(road);
        // curb
        const curbMat = noOutline(toon(0xA86259, { unique: true }));
        this.themeMats.push({ mat: curbMat, day: 0xA86259, night: 0x5A4466 });
        const curb = new THREE.Mesh(new THREE.BoxGeometry(9000, 12, 14), curbMat);
        curb.position.set(0, GROUND_Y + 5, -262);
        this.root.add(curb);
        // sidewalk
        const st = sidewalkTex();
        st.repeat.set(9000 / 130, 1);
        const swMat = noOutline(toon(0xffffff, { map: st, unique: true }));
        this.sidewalkMat = swMat;
        this.themeMats.push({ mat: swMat, day: 0xffffff, night: 0x7472A0 });
        const sw = new THREE.Mesh(new THREE.PlaneGeometry(9000, 200), swMat);
        sw.rotation.x = -Math.PI / 2;
        sw.position.set(0, SIDEWALK_Y, -368);
        this.root.add(sw);
        // far ground
        const farMat = noOutline(toon(0xD6A787, { unique: true }));
        this.themeMats.push({ mat: farMat, day: 0xD6A787, night: 0x3E3A5E });
        const far = new THREE.Mesh(new THREE.PlaneGeometry(30000, 9000), farMat);
        far.rotation.x = -Math.PI / 2;
        far.position.set(0, SIDEWALK_Y - 1, -468 - 4500);
        this.root.add(far);
    }

    // visible half-width of the play field at depth z
    halfWidthAt(z) {
        const D = this.camera.position.z;
        return (this.SW / 2) * (D - z) / D;
    }

    buildRows() {
        const self = this;
        this.rows = [
            { z: -300, items: [], gap: [140, 420], make: () => self.makeProp() },
            { z: -470, items: [], gap: [6, 50], make: () => self.makeFeature() },
            { z: -1050, items: [], gap: [0, 40], make: () => self.makeGeneric(rand(200, 360), rand(380, 720), 260) },
            { z: -1800, items: [], gap: [0, 30], make: () => self.makeGeneric(rand(260, 460), rand(480, 980), 320) },
            { z: -3200, items: [], gap: [0, 10], make: () => self.makeGeneric(rand(380, 620), rand(600, 1300), 360, true) },
        ];
        for (const row of this.rows) this.fillRow(row, true);
    }

    fillRow(row, initial) {
        const hw = this.halfWidthAt(row.z) + 500;
        if (initial && row.items.length === 0) row.cursor = -hw;
        // cursor = right edge of last item
        while (row.cursor < hw) {
            const obj = row.make();
            const gap = rand(row.gap[0], row.gap[1]);
            const x = row.cursor + gap;
            obj.position.x = x + obj.userData.width / 2;
            obj.position.z = row.z + (obj.userData.zOff || 0);
            this.root.add(obj);
            row.items.push(obj);
            row.cursor = x + obj.userData.width;
        }
    }

    makeFeature() {
        const ids = Object.keys(this.tileInfo);
        if (!ids.length) return this.makeGeneric(300, 400, 200);
        // occasionally a generic building between the hand-drawn ones
        if (Math.random() < 0.18) return this.makeGeneric(rand(180, 260), rand(300, 420), 160, false, 0x1);
        let id;
        do { id = pick(ids); } while (ids.length > 2 && this.lastTiles.includes(id));
        this.lastTiles.push(id); if (this.lastTiles.length > 2) this.lastTiles.shift();
        const info = this.tileInfo[id];
        const g = new THREE.Group();
        const planeMat = noOutline(new THREE.MeshBasicMaterial({ map: info.tex, transparent: true, alphaTest: 0.35, color: this.theme === 'night' ? 0x8088C0 : 0xffffff }));
        this.themeMats.push({ mat: planeMat, day: 0xffffff, night: 0x8088C0, temp: true });
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(info.w, info.h), planeMat);
        plane.position.set(0, SIDEWALK_Y + info.h / 2 - 2, 0);
        g.add(plane);
        // 3D body behind the art so the buildings have real depth in perspective
        const bodyMat = toon(0xffffff, { unique: true });
        bodyMat.color.copy(info.side).multiplyScalar(0.92);
        bodyMat.userData.dayColor = bodyMat.color.clone();
        this.themeMats.push({ mat: bodyMat, dayC: bodyMat.color.clone(), temp: true });
        const bh = info.h * info.bodyH;
        const bw = info.w * (info.bodyX1 - info.bodyX0);
        const body = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 200), bodyMat);
        body.position.set(info.w * ((info.bodyX0 + info.bodyX1) / 2 - 0.5), SIDEWALK_Y + bh / 2, -102);
        g.add(body);
        g.userData.width = info.w;
        g.userData.mats = [planeMat, bodyMat];
        this.applyThemeTo(planeMat, bodyMat);
        return g;
    }

    applyThemeTo(planeMat, bodyMat) {
        const night = this.theme === 'night';
        planeMat.color.setHex(night ? 0x7E86BE : 0xffffff);
        bodyMat.color.copy(bodyMat.userData.dayColor);
        if (night) bodyMat.color.multiply(new THREE.Color(0x6A70A8));
    }

    makeGeneric(w, h, d, far, tag) {
        const g = new THREE.Group();
        const idx = Math.floor(Math.random() * FACADE_COUNT);
        const cols = Math.max(2, Math.round(w / 64)), rows = Math.max(3, Math.round(h / 72));
        const f = facadeTex(idx, cols, rows, Math.floor(Math.random() * 3));
        const front = toon(0xffffff, { map: f.map, emissiveMap: f.emissive, emissive: 0x000000, unique: true });
        const side = toon(new THREE.Color(f.wall).getHex(), { unique: true });
        side.color.multiplyScalar(0.8);
        const roof = toon(new THREE.Color(f.trim).getHex(), { unique: true });
        const mats = [side, side, roof, roof, front, side];
        const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
        box.position.y = SIDEWALK_Y + h / 2;
        g.add(box);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 14, 16, d + 14), roof);
        cap.position.y = SIDEWALK_Y + h + 8;
        g.add(cap);
        // roof clutter
        const r = Math.random();
        if (r < 0.3) { // water tower
            const wt = G(g, rand(-w / 4, w / 4), SIDEWALK_Y + h + 16, 0);
            for (const [lx, lz] of [[-18, -18], [18, -18], [-18, 18], [18, 18]]) B(wt, 0x6B4B44, 4, 40, 4, lx, 20, lz);
            Cy(wt, 0xA8746A, 30, 30, 50, 0, 65, 0);
            Co(wt, 0x8D4645, 34, 24, 0, 102, 0);
        } else if (r < 0.6) {
            B(g, 0xC9C0A8, 40, 22, 30, rand(-w / 3, w / 3), SIDEWALK_Y + h + 27, 0);
        } else if (r < 0.75) {
            B(g, 0x6B4B44, 3, 90, 3, rand(-w / 3, w / 3), SIDEWALK_Y + h + 60, 0);
        }
        const tm = { front, side, roof, sideDay: side.color.clone(), roofDay: roof.color.clone(), temp: true };
        this.themeMats.push(tm);
        this.applyGenericTheme(tm);
        g.userData.width = w;
        g.userData.zOff = -d / 2;
        return addOutlines(g);
    }

    applyGenericTheme(tm) {
        const night = this.theme === 'night';
        tm.front.color.setHex(night ? 0x6870A8 : 0xffffff);
        tm.front.emissive.setHex(night ? 0xffffff : 0x000000);
        tm.front.emissiveIntensity = night ? 0.9 : 0;
        tm.side.color.copy(tm.sideDay); tm.roof.color.copy(tm.roofDay);
        if (night) { tm.side.color.multiply(new THREE.Color(0x6870A8)); tm.roof.color.multiply(new THREE.Color(0x6870A8)); }
    }

    makeProp() {
        const r = Math.random();
        let obj, w = 60;
        if (r < 0.42) { obj = buildStreetLamp(this.theme === 'night'); w = 70; this.addLampGlow(obj); }
        else if (r < 0.58) obj = buildMailbox();
        else if (r < 0.72) obj = buildHydrant();
        else if (r < 0.88) { obj = buildTree(); w = 90; }
        else { obj = buildBench(); w = 100; }
        obj.position.y = SIDEWALK_Y;
        const g = new THREE.Group();
        g.add(obj);
        g.userData.width = w;
        return g;
    }

    addLampGlow(lamp) {
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(255,225,150,0.9)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
        glow.scale.set(260, 260, 1);
        glow.position.set(38, 250, 6);
        glow.visible = this.theme === 'night';
        lamp.add(glow);
        const pool = noOutline(new THREE.MeshBasicMaterial({ map: glowTex('rgba(255,220,150,0.55)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        const poolM = new THREE.Mesh(new THREE.PlaneGeometry(300, 160), pool);
        poolM.rotation.x = -Math.PI / 2; poolM.position.set(38, 2, 40);
        poolM.visible = this.theme === 'night';
        lamp.add(poolM);
        lamp.userData.glows = [glow, poolM];
        this.lamps.push(lamp);
    }

    setTheme(theme) {
        if (this.theme === theme) return;
        this.theme = theme;
        const night = theme === 'night';
        this.scene.background = skyTex(theme);
        this.scene.fog.color.setHex(night ? 0x2A2A50 : 0xEDE3C0);
        this.nightSky.visible = night;
        this.clouds.visible = true;
        this.amb.color.setHex(night ? 0x8090D0 : 0xffffff);
        this.amb.intensity = night ? 0.8 : 1.0;
        this.hemi.intensity = night ? 0.4 : 0.8;
        this.sun.color.setHex(night ? 0xA8B8FF : 0xFFF1D8);
        this.sun.intensity = night ? 1.3 : 2.2;
        this.sun.position.set(night ? 600 : -400, 900, 1000);
        for (const m of this.themeMats) {
            if (m.front) this.applyGenericTheme(m);
            else if (m.dayC) { m.mat.color.copy(m.dayC); if (night) m.mat.color.multiply(new THREE.Color(0x6A70A8)); }
            else if (m.mat.isMeshBasicMaterial) m.mat.color.setHex(night ? 0x7E86BE : 0xffffff);
            else m.mat.color.setHex(night ? m.night : m.day);
        }
        for (const l of this.lamps) {
            l.userData.glows.forEach(gl => gl.visible = night);
            l.userData.bulb.material.color.setHex(night ? 0xFFE9A8 : 0xF4E7C4);
        }
    }

    resize(SW) {
        this.SW = SW;
        for (const row of this.rows) this.fillRow(row);
    }

    // speed in world units per 60fps frame; dt in frames
    update(speed, dtFrames, dtSec) {
        const dx = speed * dtFrames;
        this.roadMat.map.offset.x += dx / 420;
        this.sidewalkMat.map.offset.x += dx / 130;
        for (const row of this.rows) {
            const hw = this.halfWidthAt(row.z) + 500;
            for (const it of row.items) it.position.x -= dx;
            row.cursor -= dx;
            while (row.items.length && row.items[0].position.x + row.items[0].userData.width / 2 < -hw) {
                const it = row.items.shift();
                this.root.remove(it);
                this.disposeItem(it);
            }
            this.fillRow(row);
        }
        for (const c of this.clouds.children) {
            c.position.x -= c.userData.speed * dtFrames;
            if (c.position.x < -6000) c.position.x = 6000;
        }
    }

    disposeItem(it) {
        // drop theme references to temporary materials
        this.themeMats = this.themeMats.filter(m => {
            if (!m.temp) return true;
            let keep = true;
            it.traverse(o => {
                if (!o.material) return;
                const mats = Array.isArray(o.material) ? o.material : [o.material];
                if (mats.includes(m.mat) || mats.includes(m.front)) keep = false;
            });
            return keep;
        });
        it.traverse(o => {
            if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
            if (o.material) {
                const mats = Array.isArray(o.material) ? o.material : [o.material];
                for (const m of mats) if (!m.userData.cached) m.dispose();
            }
        });
        const li = this.lamps.indexOf(it.children[0]);
        if (li >= 0) this.lamps.splice(li, 1);
    }
}
