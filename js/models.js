// Procedural 3D versions of the Corginite Crisis cast, each with its own
// code-driven animation. Units are the game's pixel units (the 1600x900 play field).
import * as THREE from 'three';
import { PAL, toon, noOutline, G, S, B, Cy, Co, Cap, Tor, Rod, Decal, shade, addOutlines } from './toon.js';
import { droneDecalTex, lizardLogoTex, envelopeTex, tennisTex } from './textures.js';

const lerp = (a, b, k) => a + (b - a) * k;
function approach(obj, key, target, k) { obj[key] = lerp(obj[key], target, k); }

// Scale a model so its rest pose fits a target box; bottom-center origin.
function fitBottom(root, rig, maxW, maxH) {
    rig.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(rig);
    const size = box.getSize(new THREE.Vector3());
    const s = Math.min(maxW / size.x, maxH / size.y);
    rig.scale.setScalar(s);
    rig.position.x = -((box.min.x + box.max.x) / 2) * s;
    rig.position.y = -box.min.y * s;
    rig.position.z = -((box.min.z + box.max.z) / 2) * s;
    root.userData.fitScale = s;
    return s;
}

// ---------------------------------------------------------------- CORGI
export function buildCorgi() {
    const root = new THREE.Group();
    const rig = G(root);
    const O = PAL.corgOrange, CR = PAL.corgCream;
    const body = G(rig, 0, 46, 0);
    S(body, O, 58, 30, 29, 0, 0, 0);
    S(body, CR, 48, 19, 25, 6, -12, 0);
    S(body, O, 30, 23, 27, -32, 5, 0);
    S(body, CR, 24, 25, 26, 42, 1, 0);
    S(body, CR, 20, 22, 25, -50, -3, 0);

    const head = G(body, 60, 26, 0);
    S(head, O, 22, 21, 21, 0, 0, 0);
    S(head, CR, 16, 13, 18, 8, -8, 0);
    S(head, CR, 7, 13, 5, 12, 4, 0).rotation.z = -0.5; // white blaze
    S(head, CR, 15, 9, 10, 23, -7, 0);
    S(head, PAL.nose, 4.5, 4, 4.5, 37, -4, 0);
    S(head, 0x7A3B3B, 10, 4, 7, 22, -13, 0);
    const tongue = S(head, PAL.tongue, 6, 2.4, 4.5, 24, -16, 0);
    // superhero mask
    S(head, PAL.cape, 23.6, 8, 22.7, 3, 6, 0);
    const maskTails = [];
    for (const s of [-1, 1]) {
        S(head, 0xFFF6E0, 4.4, 4.4, 2.6, 15, 6, s * 17.6);
        S(head, PAL.dark, 2.4, 2.8, 1.6, 17.5, 6, s * 19.4);
        const tg = G(head, -22, 8, s * 3);
        B(tg, PAL.cape, 14, 4, 1.6, -7, 0, 0);
        maskTails.push(tg);
    }
    S(head, PAL.cape, 5, 5, 5, -21, 8, 0);
    const ears = [];
    for (const s of [-1, 1]) {
        const eg = G(head, -2, 15, s * 10);
        eg.rotation.x = s * 0.28;
        const e = Co(eg, O, 10, 30, 0, 14, 0, 14); e.scale.z = 0.55;
        const ei = Co(eg, CR, 6, 19, 1.5, 11, 0, 12); ei.scale.z = 0.4;
        ears.push(eg);
    }
    // collar + tag
    const collar = Tor(body, PAL.cape, 15, 2.6, 44, 12, 0); collar.rotation.y = Math.PI / 2; collar.rotation.x = 0.35;
    const tag = Cy(body, 0xEBD188, 4.5, 4.5, 2, 52, -4, 0); tag.rotation.z = Math.PI / 2;

    const legs = [];
    for (const [lx, lz, front] of [[38, 13, 1], [38, -13, 1], [-38, 13, 0], [-38, -13, 0]]) {
        const p = G(body, lx, -16, lz);
        Cap(p, O, 7.5, 10, 0, -6, 0);
        Cap(p, CR, 6.5, 8, 0, -17, 0);
        S(p, CR, 8.5, 5, 8, 3, -26, 0);
        p.userData = { front, side: lz > 0 ? 1 : -1 };
        legs.push(p);
    }

    // Cape: a strip of geometry rebuilt each frame so it can drape and stream.
    const capeSegU = 12, capeSegV = 6;
    const capeGeo = new THREE.PlaneGeometry(1, 1, capeSegU, capeSegV);
    const capeMat = toon(PAL.cape, { side: THREE.DoubleSide, unique: true });
    capeMat.userData.outlineParameters = { thickness: 0.004 };
    const cape = new THREE.Mesh(capeGeo, capeMat);
    body.add(cape);
    const capeUV = capeGeo.attributes.uv;

    fitBottom(root, rig, 150, 106);

    const st = { t: 0, pitch: 0, bodyY: 46, stretch: 1, stream: 0.3, legFrontRot: 0, legBackRot: 0, swing: 0, headRot: 0, earBack: 0, capeAmp: 2 };
    function updateCape(t) {
        const pos = capeGeo.attributes.position;
        const L = 104;
        for (let i = 0; i < pos.count; i++) {
            const u = capeUV.getX(i), v = 1 - capeUV.getY(i);
            const phi = (v * 2.5 - 0.75) * (1 - st.stream * 0.3);
            const R = 31 + 12 * u;
            const wave = Math.sin(t * (6 + st.stream * 10) - u * 5 + v * 1.3) * st.capeAmp * u;
            const lift = st.stream * u * 30;
            const x = 38 - u * L;
            const ridge = 40 - 4 * u + lift - (1 - st.stream) * u * u * 14;
            const y = ridge + (Math.cos(phi) - 1) * R + wave;
            const z = Math.sin(phi) * R + Math.sin(t * 9 - u * 4) * st.capeAmp * 0.4 * u;
            pos.setXYZ(i, x, y, z);
        }
        pos.needsUpdate = true;
        capeGeo.computeVertexNormals();
        capeGeo.computeBoundingSphere();
    }

    root.userData.update = function (dt, state) {
        st.t += dt;
        const t = st.t;
        const k = Math.min(1, dt * 12);
        let pitch = 0, bob = 0, stretch = 1, stream = 0.25, capeAmp = 2, earBack = 0;
        let fl = 0, bl = 0, swing = 0, swingAmp = 0, tail = 0;
        switch (state) {
            case 'walk':
                swingAmp = 0.75; bob = Math.abs(Math.sin(t * 14)) * 4; stream = 0.55; capeAmp = 4; earBack = 0.2;
                break;
            case 'jump':
                pitch = 0.22; fl = -1.0; bl = 1.0; stream = 0.9; capeAmp = 6; earBack = 0.5;
                break;
            case 'dive':
                pitch = -0.55; fl = -1.3; bl = 0.6; stream = 1.0; capeAmp = 7; earBack = 0.8;
                break;
            case 'dash':
                pitch = 0; fl = -1.4; bl = 1.3; stretch = 1.15; stream = 1.0; capeAmp = 3; earBack = 1;
                break;
            case 'fall':
                pitch = -0.1; fl = -0.4; bl = 0.4; stream = 0.7; capeAmp = 5;
                break;
            case 'bite':
                pitch = -0.2; fl = -0.8; bl = 0.8; stream = 0.8; capeAmp = 6; earBack = 0.6;
                break;
            default: // stand / idle
                bob = Math.sin(t * 3) * 1.2; stream = 0.2; capeAmp = 2.5;
        }
        approach(st, 'pitch', pitch, k);
        approach(st, 'stretch', stretch, k);
        approach(st, 'stream', stream, k * 0.6);
        approach(st, 'capeAmp', capeAmp, k);
        approach(st, 'earBack', earBack, k);
        approach(st, 'legFrontRot', fl, k);
        approach(st, 'legBackRot', bl, k);
        approach(st, 'swing', swingAmp, k);
        body.rotation.z = st.pitch;
        body.position.y = 46 + bob;
        body.scale.x = st.stretch;
        for (const p of legs) {
            const ph = (p.userData.front ? 0 : Math.PI) + (p.userData.side > 0 ? 0 : Math.PI * 0.85);
            const base = p.userData.front ? st.legFrontRot : st.legBackRot;
            p.rotation.z = base + Math.sin(t * 14 + ph) * st.swing;
        }
        head.rotation.z = -st.pitch * 0.6 + Math.sin(t * 2.2) * 0.04;
        for (const e of ears) e.rotation.z = st.earBack * 0.9 + Math.sin(t * 7 + e.position.z) * 0.04;
        for (const m of maskTails) m.rotation.z = Math.sin(t * 15 + m.position.z) * 0.3 * (0.3 + st.stream);
        tongue.position.y = -16 + Math.sin(t * 16) * 0.8;
        tongue.rotation.z = Math.sin(t * 9) * 0.15;
        tag.rotation.x = Math.sin(t * 8) * 0.3;
        updateCape(t);
    };
    root.userData.update(0.016, 'stand');
    addOutlines(root);
    return root;
}

// ---------------------------------------------------------------- DRONES
// Built in final pixel units with origin at the TOP-CENTER of its gameplay box.
// bodyTop: distance from box top to the deck the corgi stands on.
function buildDroneCore(parent, variant, bodyTop) {
    const g = G(parent, 0, -bodyTop, 0);
    const BW = 112, BH = 56, BD = 70;
    B(g, PAL.droneCream, BW, BH, BD, 0, -BH / 2, 0);
    B(g, PAL.droneRed, BW + 1.5, 7, BD + 1.5, 0, -BH + 14, 0);
    const dt = droneDecalTex(variant);
    Decal(g, dt, 58, 42, -22, -BH / 2 + 3, BD / 2 + 0.9);
    const sideDecal = Decal(g, dt, 50, 37, -BW / 2 - 0.9, -BH / 2 + 3, 0);
    sideDecal.rotation.y = -Math.PI / 2;
    if (variant === 'c') { // tied up with straps
        const strap = 0xA0554C;
        B(g, strap, 6, BH + 2, BD + 3, -18, -BH / 2, 0);
        B(g, strap, BW + 3, 6, BD + 3, 0, -BH / 2 - 4, 0);
        const x1 = B(g, strap, 6, 70, 2, -22, -BH / 2, BD / 2 + 1.5); x1.rotation.z = 0.7;
        const x2 = B(g, strap, 6, 70, 2, -22, -BH / 2, BD / 2 + 1.5); x2.rotation.z = -0.7;
    }
    // legs
    for (const [lx, lz] of [[-42, 24], [42, 24], [-42, -24], [42, -24]]) {
        const l = B(g, PAL.droneCream, 9, 22, 9, lx, -BH - 9, lz);
        l.rotation.z = lx > 0 ? -0.18 : 0.18;
    }
    // arms + rotors
    const props = [];
    for (const [ax, az] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
        const sx = ax * 44, sz = az * 26, mx = ax * 80, mz = az * 30;
        Rod(g, PAL.droneTeal, 6, [sx, -6, sz], [mx, 14, mz]);
        B(g, PAL.droneTeal, 14, 26, 14, mx, 10, mz);
        Cy(g, PAL.droneTeal, 6, 6, 10, mx, 26, mz);
        const p = G(g, mx, 32, mz);
        S(p, PAL.prop, 4.5, 4.5, 4.5);
        for (const r of [0, Math.PI / 2]) {
            const blade = B(p, PAL.prop, 46, 2.2, 8.5, 0, 0, 0);
            blade.rotation.y = r;
        }
        p.rotation.y = Math.random() * 6;
        props.push(p);
    }
    return { core: g, props };
}

export const DRONE_ASPECT = { a: 0.548, b: 0.548, c: 0.548, d: 0.548, e: 0.548, 3: 1.091, 4: 1.308 };

export function buildDrone(variant, opts) {
    opts = opts || {};
    const root = new THREE.Group();
    const w = opts.w || 213;
    const h = w * (DRONE_ASPECT[variant] || 0.548);
    const s = w / 213;
    const rig = G(root); rig.scale.setScalar(s);
    const H = h / s;
    const bodyTop = variant === 3 ? 0.35 * H - 10 : variant === 4 ? 0.27 * H - 10 : 0.45 * H - 10;
    const decal = (variant === 3 || variant === 4) ? 'a' : variant;
    const { core, props } = buildDroneCore(rig, decal, bodyTop);
    let swinger = null, hanger = null;
    if (variant === 3) {
        swinger = G(rig, 0, -bodyTop - 70, 0);
        Rod(swinger, PAL.bagBrown, 2.5, [-26, 0, 18], [-14, -100, 14]);
        Rod(swinger, PAL.bagBrown, 2.5, [26, 0, 18], [14, -100, 14]);
        const bag = G(swinger, 0, -118, 0);
        B(bag, PAL.bagTan, 66, 44, 28, 0, 0, 0);
        const flap = B(bag, shade(PAL.bagTan, 0.85), 68, 24, 30, 0, 12, 1); flap.rotation.x = 0.05;
        S(bag, 0xEBD188, 3, 3, 2, 0, 0, 16);
        const env = Decal(bag, envelopeTex(), 26, 18, 14, 26, 2); env.rotation.z = 0.3;
    } else if (variant === 4) {
        swinger = G(rig, 0, -bodyTop - 74, 0);
        const lzSkin = opts.hangerLizard != null ? LIZARD_SKINS[opts.hangerLizard % LIZARD_SKINS.length] : null;
        hanger = buildHuman(opts.hanger || WALKERS[3], { pose: 'hang', lizard: lzSkin, keepHat: !!lzSkin });
        const hh = H - bodyTop - 74;
        const hs = hh / 175;
        hanger.scale.setScalar(hs);
        hanger.position.set(0, -hh, 6);
        hanger.rotation.y = -0.3;
        swinger.add(hanger);
    }
    root.userData.props = props;
    root.userData.update = function (dt, state) {
        const spin = state === 'falling' ? 14 : 38;
        for (const p of props) p.rotation.y += spin * dt;
        if (swinger) {
            const t = (root.userData.t = (root.userData.t || 0) + dt);
            swinger.rotation.z = Math.sin(t * 2.6) * 0.12;
            if (hanger) hanger.userData.update(dt, 'hang');
        }
    };
    addOutlines(root);
    return root;
}

// ---------------------------------------------------------------- HUMANS / LIZARDS
// Mail-carrier variants (4-5 per enemy type, as requested). Facing +x when built.
export const WALKERS = [
    { name: 'Old Pete', skin: 0xF2C29A, hair: 0xF4F1EA, hairStyle: 'short', beard: 0xF4F1EA, hat: 'trucker', hatColor: PAL.postTeal,
      shirt: PAL.jacket, sleeve: 'long', tie: PAL.postTeal, collar: 0xFFFFFF, pants: PAL.pantsLight, shoes: PAL.boot, bag: PAL.bagTan, belly: 1.3 },
    { name: 'Clipboard Carla', skin: 0xF4C39A, hair: 0xE8CF86, hairStyle: 'ponytail', hat: 'peaked', hatColor: PAL.capSage,
      shirt: PAL.sage, sleeve: 'short', pants: PAL.coral, shoes: 0x8E5248, bag: PAL.capBand, prop: 'clipboard', angry: true },
    { name: 'Shoving Sam', skin: 0xE9B48C, hair: 0x8A5A3A, hairStyle: 'ponytail', hat: 'peaked', hatColor: PAL.capSage,
      shirt: PAL.sage, sleeve: 'short', pants: PAL.coral, shoes: 0x8E5248, bag: PAL.bagBrown, angry: true, prop: 'push' },
    { name: 'Red Rita', skin: 0x6E4430, hair: 0xC9594A, hairStyle: 'long', hat: 'peaked', hatColor: 0x7A4A44,
      shirt: PAL.sage, sleeve: 'short', pants: PAL.pantsLight, shoes: 0x7A4A44, bag: PAL.bagTan, slim: true },
    { name: 'Parcel Pablo', skin: 0xC98E64, hair: 0x3A2A2A, hairStyle: 'curly', hat: 'trucker', hatColor: PAL.postTeal,
      shirt: PAL.sage, sleeve: 'short', pants: PAL.coral, shoes: PAL.boot, bag: PAL.bagBrown, prop: 'parcel' },
];
export const BIKERS = [
    { name: 'Specs Steve', skin: 0xF2C29A, hair: 0xA0613E, hairStyle: 'short', hat: 'trucker', hatColor: PAL.postTeal, glasses: true,
      shirt: PAL.sage, sleeve: 'short', pants: PAL.pantsLight, shoes: 0x6E4038, bag: PAL.bagTan, letters: true, bike: { body: 0xF2DFA6, frame: PAL.postTeal } },
    { name: 'Breezy Bea', skin: 0xF4C39A, hair: 0xE8CF86, hairStyle: 'ponytail', hat: 'peaked', hatColor: PAL.capSage,
      shirt: PAL.sage, sleeve: 'short', pants: PAL.coral, shoes: 0x8E5248, bag: PAL.capBand, bike: { body: 0xE9A08A, frame: PAL.postTeal } },
    { name: 'Grandpa Gus', skin: 0xF0BE98, hair: 0xF4F1EA, hairStyle: 'bald', beard: 0xF4F1EA, hat: 'trucker', hatColor: 0x2F6A58,
      shirt: PAL.jacket, sleeve: 'long', pants: PAL.pantsLight, shoes: PAL.boot, bag: PAL.bagTan, belly: 1.2, bike: { body: 0xB9C3A0, frame: 0x8D4645 } },
    { name: 'Dash Dwayne', skin: 0x7A4B33, hair: 0x2A1E1E, hairStyle: 'bald', hat: 'trucker', hatColor: PAL.postTeal, glasses: true,
      shirt: PAL.sage, sleeve: 'short', pants: PAL.coral, shoes: 0x5E3A32, bag: PAL.bagBrown, letters: true, bike: { body: 0xF2DFA6, frame: 0x5E8C7C } },
    { name: 'Rosie Rush', skin: 0xE0A57E, hair: 0xC9594A, hairStyle: 'long', hat: 'peaked', hatColor: PAL.capSage,
      shirt: PAL.sage, sleeve: 'short', pants: PAL.pantsLight, shoes: 0x8E5248, bag: PAL.bagTan, slim: true, bike: { body: 0xEBD188, frame: PAL.postTeal } },
];
// Reptilian skins for the level 2 "lizard attack" versions
export const LIZARD_SKINS = [
    { skin: 0x6E9F5A, belly: 0xD9E3A0, eye: 0xF5D547, spike: 0x4E7A45 },
    { skin: 0x4F8F84, belly: 0xCFE0C0, eye: 0xF7A23C, spike: 0x356B62 },
    { skin: 0x8E9B4E, belly: 0xEADFA0, eye: 0xE8553C, spike: 0x6B7538 },
    { skin: 0x7B6E9B, belly: 0xD9CFE6, eye: 0xC8F03C, spike: 0x564B75 },
    { skin: 0xC9794A, belly: 0xF2D49A, eye: 0x8FE3D0, spike: 0x96522E },
];

export function buildHuman(o, opts) {
    opts = opts || {};
    const lz = opts.lizard || null;
    const root = new THREE.Group();
    const rig = G(root);
    const skin = lz ? lz.skin : o.skin;
    const torsoR = o.slim ? 19 : 22;
    const hips = G(rig, 0, 84, 0);
    // legs
    const legs = [];
    for (const s of [1, -1]) {
        const hip = G(hips, 0, 0, s * 10);
        Cap(hip, o.pants, 9, 22, 0, -20, 0);
        const knee = G(hip, 0, -40, 0);
        Cap(knee, o.pants, 8, 22, 0, -18, 0);
        if (lz) {
            S(knee, lz.skin, 12, 6, 9, 6, -39, 0);
            for (const cz of [-5, 0, 5]) { const c = Co(knee, 0xF4F1EA, 2, 7, 18, -40, cz, 6); c.rotation.z = -Math.PI / 2; }
        } else {
            S(knee, o.shoes, 13, 7, 8.5, 5, -39, 0);
        }
        legs.push({ hip, knee, s });
    }
    S(hips, o.pants, torsoR, 12, 17, 0, 2, 0);
    // torso
    const torso = G(hips, 0, 0, 0);
    const tm = Cap(torso, o.shirt, torsoR, 26, 0, 32, 0); tm.scale.z = 0.78;
    if (o.belly) S(torso, o.shirt, 20 * o.belly, 22, 17 * o.belly, 6, 24, 0);
    if (o.collar) { S(torso, o.collar, 10, 5, 10, 6, 64, 0); }
    if (o.tie) { const t = B(torso, o.tie, 3, 26, 6, torsoR - 0.5 + (o.belly ? 6 : 0), 48, 0); t.rotation.z = o.belly ? -0.2 : 0; }
    if (o.sleeve === 'long') { // jacket lapels
        for (const s of [-1, 1]) { const l = B(torso, shade(o.shirt, 0.88), 3, 30, 8, torsoR - 1, 52, s * 7); l.rotation.x = s * 0.3; }
    }
    if (lz) S(torso, lz.belly, torsoR * 0.55, 18, 12, torsoR * 0.55, 52, 0); // scaly chest through torn shirt
    // bag + strap (on the camera-facing side, local -z)
    if (o.bag) {
        const strap = B(torso, o.bag, 3, 76, 5, torsoR * 0.75, 38, 0); strap.rotation.x = -0.62;
        const bag = G(torso, -2, 14, -torsoR - 6);
        B(bag, o.bag, 30, 26, 10, 0, 0, 0);
        B(bag, shade(o.bag, 0.85), 31, 13, 11, 0, 7, -0.5);
        S(bag, 0xEBD188, 2.5, 2.5, 2, 0, 2, -6);
        if (o.letters) { const e = Decal(bag, envelopeTex(), 16, 11, -4, 16, 0); e.rotation.z = 0.25; Decal(bag, envelopeTex(), 16, 11, 5, 18, 1).rotation.z = -0.2; }
        torso.userData.bag = bag;
    }
    // arms
    const arms = [];
    for (const s of [1, -1]) {
        const sh = G(torso, 0, 56, s * (torsoR + 4));
        const sleeveCol = o.shirt;
        Cap(sh, sleeveCol, 8, 12, 0, -11, 0);
        const el = G(sh, 0, -25, 0);
        Cap(el, o.sleeve === 'long' ? sleeveCol : skin, 6.5, 13, 0, -10, 0);
        S(el, skin, 7, 7.5, 7, 0, -24, 0);
        if (lz) for (const cz of [-3, 0, 3]) { const c = Co(el, 0xF4F1EA, 1.6, 6, 3, -31, cz, 6); c.rotation.z = Math.PI; }
        arms.push({ sh, el, s });
    }
    // props
    let propObj = null;
    if (o.prop === 'clipboard') {
        propObj = G(torso, torsoR + 10, 44, 0);
        B(propObj, 0x9B5A4E, 3, 34, 26, 0, 0, 0);
        B(propObj, 0xFFF8EA, 1, 26, 20, 1.6, -2, 0);
        const pen = Cy(propObj, 0xDA6A5C, 1.4, 1.4, 22, 2.5, -2, 10); pen.rotation.x = 0.2;
    } else if (o.prop === 'parcel') {
        propObj = G(torso, torsoR + 14, 36, 0);
        B(propObj, 0xC9A06A, 24, 22, 30, 0, 0, 0);
        B(propObj, 0xE8D8A8, 24.5, 4, 30.5, 0, 0, 0);
    }
    // head
    Cy(torso, skin, 7, 8, 12, 2, 70, 0);
    const head = G(torso, 2, 88, 0);
    let jaw = null;
    if (lz) {
        S(head, skin, 17, 16, 16, 0, 2, 0);
        S(head, skin, 24, 11, 13, 16, 0, 0);
        jaw = G(head, 4, -6, 0);
        S(jaw, lz.belly, 22, 5.5, 11, 12, -3, 0);
        for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const tt = Co(jaw, 0xFFFFFF, 1.4, 4, 18 + i * 5, 2, s * 8, 5); }
        S(head, PAL.dark, 1.5, 1.5, 1.5, 38, 4, 4); S(head, PAL.dark, 1.5, 1.5, 1.5, 38, 4, -4);
        const eyeMat = toon(lz.eye, { emissive: lz.eye, emissiveIntensity: 0.35 });
        for (const s of [-1, 1]) {
            S(head, skin, 7, 6, 6, 8, 11, s * 10);
            S(head, eyeMat, 5, 5, 4, 10, 12, s * 12);
            B(head, PAL.dark, 1.6, 7, 2, 13.5, 12, s * 14.5);
        }
        for (let i = 0; i < 5; i++) { const sp = Co(head, lz.spike, 4, 11, -4 - i * 6, 17 - i * 4, 0, 6); sp.rotation.z = 0.5 + i * 0.15; }
        if (o.hat && opts.keepHat) {
            Cy(head, o.hatColor, 19, 16, 9, -2, 18, 0);
        }
    } else {
        S(head, skin, 18, 19, 17, 0, 0, 0);
        S(head, shade(skin, 0.95), 4.5, 5, 4.5, 18, -2, 0);
        B(head, 0x7A3B3B, 1, 1.6, 7, 17.2, -10, 0);
        for (const s of [-1, 1]) {
            S(head, 0xFFF8EA, 3.6, 4.2, 2.2, 15.2, 3, s * 7.2);
            S(head, PAL.dark, 2.0, 2.8, 1.6, 16.9, 3, s * 7.4);
            const br = B(head, o.beard && !o.hair ? o.beard : o.hair, 2, 2.5, 8, 16.5, 9, s * 7);
            br.rotation.x = o.angry ? s * 0.45 : 0;
            S(head, skin, 4, 6, 3, -1, 0, s * 17);
        }
        const hc = o.hair;
        switch (o.hairStyle) {
            case 'short': S(head, hc, 18.5, 12, 18, -3, 8, 0); S(head, hc, 14, 15, 16.5, -7, 1, 0); break;
            case 'ponytail': {
                S(head, hc, 18.5, 12, 18, -3, 8, 0); S(head, hc, 14, 15, 16.5, -7, 1, 0);
                const pt = Cap(head, hc, 7.5, 20, -22, -10, 0); pt.rotation.z = -0.5;
                break;
            }
            case 'long': S(head, hc, 18.5, 12, 18, -3, 8, 0); S(head, hc, 15, 30, 18, -8, -12, 0); break;
            case 'curly': for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; S(head, hc, 8, 8, 8, -4 + Math.cos(a) * 12, 10 + Math.sin(a) * 4, Math.sin(a) * 13); } break;
            default: break;
        }
        if (o.beard) { S(head, o.beard, 15, 13, 16, 5, -10, 0); S(head, o.beard, 6, 3, 9, 18, -6, 0); }
        if (o.glasses) {
            for (const s of [-1, 1]) { const r = Tor(head, PAL.dark, 4.5, 0.9, 17.5, 3, s * 7); r.rotation.y = Math.PI / 2; }
            B(head, PAL.dark, 1, 1, 5, 18, 3, 0);
        }
    }
    if (!lz || opts.keepHat) {
        if (o.hat === 'peaked') {
            Cy(head, o.hatColor, 21, 18, 10, -1, 18, 0);
            Cy(head, PAL.capBand, 18.5, 18.5, 4.5, -1, 13, 0);
            S(head, PAL.capBand, 12, 2, 15, 15, 11, 0);
        } else if (o.hat === 'trucker') {
            S(head, o.hatColor, 19.5, 13, 18.5, -1, 11, 0);
            S(head, o.hatColor, 14, 2, 14, 19, 10, 0);
            const patch = Decal(head, lizardLogoTex(), 14, 10, 17.5, 16, 0);
            patch.rotation.y = Math.PI / 2;
        }
    }
    // tail
    let tail = null;
    if (lz) {
        tail = G(hips, -14, 6, 0);
        let p = tail;
        const segs = [];
        for (let i = 0; i < 4; i++) {
            const seg = G(p, i === 0 ? 0 : -16, 0, 0);
            const c = Co(seg, lz.skin, 9 - i * 2, 22, -8, 0, 0, 10); c.rotation.z = Math.PI / 2;
            segs.push(seg); p = seg;
        }
        tail.userData.segs = segs;
        tail.rotation.z = -0.6;
    }

    root.userData.parts = { hips, torso, head, legs, arms, jaw, tail, propObj };
    const st = { t: Math.random() * 10, phase: Math.random() * 6 };
    const pose = opts.pose || 'walk';
    root.userData.update = function (dt, state) {
        st.t += dt;
        const t = st.t;
        state = state || pose;
        let bob = 0, lean = 0;
        const walkSp = 9;
        legs.forEach(({ hip, knee, s }, i) => {
            const ph = t * walkSp + (i ? Math.PI : 0);
            if (state === 'walk') {
                hip.rotation.z = Math.sin(ph) * 0.55;
                knee.rotation.z = -Math.max(0, Math.sin(ph + 1.7)) * 0.9;
            } else if (state === 'hang') {
                hip.rotation.z = Math.sin(t * 6 + (i ? Math.PI : 0)) * 0.5 + 0.2;
                knee.rotation.z = -0.6 - Math.sin(t * 6 + (i ? 0 : Math.PI)) * 0.4;
            } else if (state === 'sit') {
                const pp = t * 10 + (i ? Math.PI : 0);
                hip.rotation.z = 1.25 + Math.sin(pp) * 0.25;
                knee.rotation.z = -1.45 + Math.cos(pp) * 0.3;
            } else if (state === 'hiss' || state === 'shake') {
                hip.rotation.z = (i ? -0.25 : 0.25); knee.rotation.z = -0.3;
            } else {
                hip.rotation.z = lerp(hip.rotation.z, 0, 0.2); knee.rotation.z = lerp(knee.rotation.z, 0, 0.2);
            }
        });
        if (state === 'walk') { bob = Math.abs(Math.cos(t * walkSp)) * 3; lean = -0.06; }
        if (state === 'sit') lean = -0.18;
        hips.position.y = 84 + bob;
        torso.rotation.z = lean;
        arms.forEach(({ sh, el, s }, i) => {
            if (state === 'hang') { sh.rotation.z = Math.PI * 0.92 + Math.sin(t * 3 + i) * 0.05; sh.rotation.x = s * 0.25; el.rotation.z = 0.15; return; }
            if (state === 'sit') { sh.rotation.z = 1.05; el.rotation.z = 0.35; sh.rotation.x = 0; return; }
            if (state === 'hiss') { sh.rotation.z = 1.6 + Math.sin(t * 20 + i) * 0.15; el.rotation.z = 0.9; sh.rotation.x = s * -0.2; return; }
            if (state === 'shake') { sh.rotation.z = 0.3 + Math.sin(t * 40 + i) * 0.3; el.rotation.z = 0.5; return; }
            if (o.prop === 'clipboard' || o.prop === 'parcel') { sh.rotation.z = 0.7; el.rotation.z = 1.2; sh.rotation.x = s * 0.25; return; }
            if (o.prop === 'push') { sh.rotation.z = 1.5 + Math.sin(t * 9) * 0.08; el.rotation.z = 0.1; return; }
            if (o.belly && s < 0 && o.bag) { sh.rotation.z = 0.25; el.rotation.z = 0.9; return; } // holds bag strap
            sh.rotation.z = state === 'walk' ? -Math.sin(t * walkSp + (i ? Math.PI : 0)) * 0.5 : 0;
            el.rotation.z = state === 'walk' ? 0.35 : 0.1;
        });
        if (propObj) propObj.visible = state !== 'hang' && state !== 'hiss';
        head.rotation.z = state === 'shake' ? Math.sin(t * 50) * 0.15 : Math.sin(t * 4) * 0.03;
        if (jaw) jaw.rotation.z = state === 'hiss' ? -0.45 - Math.sin(t * 25) * 0.1 : -0.1 - Math.max(0, Math.sin(t * 2)) * 0.15;
        if (tail) {
            tail.userData.segs.forEach((sg, i) => { sg.rotation.y = Math.sin(t * 4 - i * 0.8) * 0.25; sg.rotation.z = (i ? 0.15 : 0) + Math.sin(t * 3 - i) * 0.05; });
        }
        if (torso.userData.bag) torso.userData.bag.rotation.z = state === 'walk' ? Math.sin(t * walkSp) * 0.08 : 0;
    };
    root.userData.update(0.016, pose);
    return root;
}

// A walking mail carrier sized to the gameplay box (w x h), facing left.
export function buildWalker(idx, lizardIdx) {
    const o = WALKERS[idx % WALKERS.length];
    const root = new THREE.Group();
    const lz = lizardIdx != null ? LIZARD_SKINS[lizardIdx % LIZARD_SKINS.length] : null;
    const human = buildHuman(o, { pose: 'walk', lizard: lz, keepHat: lz && idx % 2 === 0 });
    const holder = G(root);
    holder.add(human);
    fitBottom(root, holder, 150, 182);
    root.userData.human = human;
    root.userData.update = (dt, state) => human.userData.update(dt, state || 'walk');
    addOutlines(root);
    return root;
}

// ---------------------------------------------------------------- BIKE (moped)
export function buildBiker(idx, lizardIdx) {
    const o = BIKERS[idx % BIKERS.length];
    const lz = lizardIdx != null ? LIZARD_SKINS[lizardIdx % LIZARD_SKINS.length] : null;
    const root = new THREE.Group();
    const rig = G(root);
    const bike = G(rig);
    const BODY = o.bike.body, FRAME = o.bike.frame, TIRE = 0x8C4A45;
    const wheels = [];
    for (const wx of [-50, 50]) {
        const w = G(bike, wx, 24, 0);
        Tor(w, TIRE, 20, 5, 0, 0, 0);
        Tor(w, shade(TIRE, 1.25), 14, 1.6, 0, 0, 0);
        const spokes = G(w);
        for (let i = 0; i < 4; i++) { const sp = B(spokes, 0xE8D8C0, 1.6, 28, 1.6, 0, 0, 0); sp.rotation.z = i * Math.PI / 4; }
        Cy(w, FRAME, 4.5, 4.5, 12, 0, 0, 0).rotation.x = Math.PI / 2;
        wheels.push(w);
    }
    // rear body shell + fenders
    S(bike, BODY, 32, 17, 15, -44, 46, 0);
    S(bike, BODY, 24, 7, 9, 50, 45, 0);
    B(bike, PAL.droneRed, 50, 3, 30.5, -46, 40, 0);
    const lr = Decal(bike, lizardLogoTex(), 26, 18, -44, 48, -15.3); lr.rotation.y = Math.PI;
    // frame
    Rod(bike, FRAME, 4.5, [-30, 40, 0], [34, 52, 0]);
    Rod(bike, FRAME, 4, [-6, 30, 0], [34, 52, 0]);
    Rod(bike, FRAME, 4, [-34, 46, 0], [-26, 64, 0]);
    // leg shield with logo
    const shield = S(bike, BODY, 6, 26, 15, 28, 52, 0); shield.rotation.z = -0.35;
    const ls = Decal(bike, lizardLogoTex(), 18, 13, 26, 54, -15.5); ls.rotation.y = Math.PI;
    // fork, column, handlebar
    Rod(bike, FRAME, 3.5, [50, 24, 5], [38, 92, 5]);
    Rod(bike, FRAME, 3.5, [50, 24, -5], [38, 92, -5]);
    Rod(bike, FRAME, 3, [36, 94, -16], [36, 94, 16]);
    Rod(bike, FRAME, 3, [38, 92, 0], [30, 96, 0]);
    S(bike, PAL.dark, 3.4, 3.4, 5, 36, 94, 17); S(bike, PAL.dark, 3.4, 3.4, 5, 36, 94, -17);
    S(bike, 0xFFF1B0, 5, 5, 5, 52, 76, 0);
    // basket
    const bk = G(bike, 62, 74, 0);
    for (const [bx, bz] of [[-10, -12], [10, -12], [-10, 12], [10, 12]]) Rod(bk, 0xE8D8C0, 1, [bx, -9, bz], [bx, 9, bz]);
    for (const by of [-9, 0, 9]) { Rod(bk, 0xE8D8C0, 1, [-10, by, -12], [10, by, -12]); Rod(bk, 0xE8D8C0, 1, [-10, by, 12], [10, by, 12]); Rod(bk, 0xE8D8C0, 1, [10, by, -12], [10, by, 12]); Rod(bk, 0xE8D8C0, 1, [-10, by, -12], [-10, by, 12]); }
    B(bk, 0xE8D8C0, 20, 1, 24, 0, -9, 0);
    // seat
    B(bike, 0x6E3E3A, 30, 7, 14, -24, 66, 0);
    // pedals
    const crank = G(bike, -4, 28, 0);
    B(crank, PAL.dark, 3, 22, 3, 0, 0, 7); B(crank, PAL.dark, 3, 22, 3, 0, 0, -7).rotation.z = Math.PI;
    // rider
    const rider = buildHuman(o, { pose: 'sit', lizard: lz, keepHat: !!lz });
    rider.position.set(-30, 66 - 84 + 2, 0);
    bike.add(rider);
    const holder = G(root); holder.add(rig);
    fitBottom(root, holder, 210, 172);
    root.userData.update = function (dt) {
        const t = (root.userData.t = (root.userData.t || 0) + dt);
        for (const w of wheels) w.rotation.z -= dt * 14;
        crank.rotation.z -= dt * 10;
        bike.position.y = Math.abs(Math.sin(t * 18)) * 1.2;
        rider.userData.update(dt, 'sit');
    };
    addOutlines(root);
    return root;
}

// ---------------------------------------------------------------- PICKUPS
export function buildMail() {
    const root = new THREE.Group();
    const spin = G(root, 0, 0, 0);
    const env = new THREE.Mesh(new THREE.BoxGeometry(72, 50, 5), [
        toon(0xF6E3AA), toon(0xF6E3AA), toon(0xF6E3AA), toon(0xF6E3AA),
        new THREE.MeshToonMaterial({ map: envelopeTex() }), new THREE.MeshToonMaterial({ map: envelopeTex() }),
    ]);
    spin.add(env);
    root.userData.update = (dt) => {
        const t = (root.userData.t = (root.userData.t || Math.random() * 5) + dt);
        spin.rotation.y = Math.sin(t * 2) * 0.6;
        spin.rotation.z = Math.sin(t * 1.5) * 0.12;
        spin.position.y = Math.sin(t * 3) * 6;
    };
    addOutlines(root);
    return root;
}

export function buildBone() {
    const root = new THREE.Group();
    const spin = G(root);
    const c = PAL.cream;
    const shaft = Cy(spin, c, 6, 6, 38, 0, 0, 0); shaft.rotation.z = Math.PI / 2;
    for (const x of [-20, 20]) for (const y of [-6, 6]) S(spin, c, 8, 8, 8, x, y, 0);
    spin.rotation.z = 0.5;
    root.userData.update = (dt) => {
        const t = (root.userData.t = (root.userData.t || Math.random() * 5) + dt);
        spin.rotation.y = t * 3;
        spin.position.y = Math.sin(t * 3) * 5;
    };
    addOutlines(root);
    return root;
}

export function buildTennisBall(r) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r || 14, 18, 14), new THREE.MeshToonMaterial({ map: tennisTex() }));
    return addOutlines(m);
}

// ---------------------------------------------------------------- STREET PROPS
export function buildStreetLamp(night) {
    const g = new THREE.Group();
    Cy(g, 0x4E6E64, 5, 7, 260, 0, 130, 0);
    Cy(g, 0x4E6E64, 12, 14, 14, 0, 7, 0);
    const arm = Rod(g, 0x4E6E64, 3.5, [0, 250, 0], [34, 268, 0]);
    Cy(g, 0x4E6E64, 4, 14, 12, 38, 262, 0);
    const bulbMat = new THREE.MeshBasicMaterial({ color: night ? 0xFFE9A8 : 0xF4E7C4 });
    noOutline(bulbMat);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(7, 10, 8), bulbMat);
    bulb.position.set(38, 254, 0);
    g.add(bulb);
    g.userData.bulb = bulb;
    return addOutlines(g);
}

export function buildMailbox() {
    const g = new THREE.Group();
    B(g, 0x4E6E64, 8, 40, 8, 0, 20, 0);
    const box = B(g, PAL.postTeal, 34, 30, 28, 0, 54, 0);
    const top = Cy(g, PAL.postTeal, 14, 14, 34, 0, 69, 0); top.rotation.z = Math.PI / 2; top.scale.z = 1;
    const d = Decal(g, lizardLogoTex(), 22, 16, 0, 54, 14.2);
    return addOutlines(g);
}

export function buildHydrant() {
    const g = new THREE.Group();
    Cy(g, 0xC9645A, 9, 10, 30, 0, 15, 0);
    S(g, 0xC9645A, 9, 7, 9, 0, 31, 0);
    Cy(g, 0xC9645A, 4, 4, 26, 0, 20, 0).rotation.x = Math.PI / 2;
    Cy(g, 0xA8574F, 12, 12, 4, 0, 2, 0);
    return addOutlines(g);
}

export function buildTree() {
    const g = new THREE.Group();
    Cy(g, 0x8D5A48, 6, 8, 90, 0, 45, 0);
    S(g, 0x7FA06A, 40, 36, 34, 0, 110, 0);
    S(g, 0x8DAF74, 28, 26, 26, 20, 128, 8);
    S(g, 0x6E9160, 26, 24, 24, -22, 100, -4);
    B(g, 0xA86259, 40, 6, 40, 0, 1, 0);
    return addOutlines(g);
}

export function buildBench() {
    const g = new THREE.Group();
    B(g, 0xC08066, 90, 6, 22, 0, 28, 0);
    B(g, 0xC08066, 90, 20, 5, 0, 46, -10);
    for (const x of [-38, 38]) B(g, 0x4E6E64, 5, 28, 20, x, 14, 0);
    return addOutlines(g);
}
