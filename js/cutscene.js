// Fully staged 3D version of the level 1 -> 2 "static" action beat:
// mail carriers rip off their disguises, Super Corg fights, then Agent
// Barklee's tennis-ball mortar team wipes the reptilians out.
import * as THREE from 'three';
import { buildWalker, buildTennisBall, WALKERS, LIZARD_SKINS } from './models.js';
import { GROUND_Y } from './world.js';
import { noOutline, disposeModel } from './toon.js';
import { sfx } from './sfx.js';

const FACE_RIGHT = -0.3, FACE_LEFT = -Math.PI + 0.3;

const CAPTIONS = [
    [0.2, '[SFX: BZZZZT! CRACKLE!] The transmission cuts to heavy static...'],
    [1.6, 'Shadows stretch across the street as the local mail carriers close in.'],
    [4.1, 'They violently rip off their human disguises, revealing scaly, hissing reptilians underneath!'],
    [5.7, 'Super Corg springs into action, dodging razor-sharp claws and biting back!'],
    [8.0, '...but the reptilian numbers quickly overwhelm the perimeter.'],
    [9.6, '[SFX: THWACK! THWACK! THWACK!] A barrage of neon-green tennis balls rains down from above!'],
    [12.6, 'A brilliant flash of kinetic energy, and the reptilian forces are vaporized.'],
];
export const ACTION_LENGTH = 15.2;

export class ActionScene {
    constructor(api) {
        this.api = api; // { scene, corgModel, cam, D, spawnParticles, captionEl }
    }

    start(onDone) {
        const a = this.api;
        this.onDone = onDone;
        this.t = 0;
        this.capIdx = 0;
        this.actors = [];
        this.balls = [];
        this.flashes = [];
        this.group = new THREE.Group();
        a.scene.add(this.group);
        this.corg = { x: 0, y: GROUND_Y, vx: 0, vy: 0, state: 'stand', air: false, face: 1 };
        this.beats = [
            [0.0, () => { sfx.static(); a.staticBurst(900); }],
            [1.0, () => {
                this.addWalker(1, -1150, -340, false);
                this.addWalker(2, -1350, -580, false);
                this.addWalker(0, 1150, 340, false);
                this.addWalker(4, 1350, 600, false);
            }],
            [3.4, () => this.actors.forEach(x => { x.state = 'shake'; })],
            [4.1, () => { sfx.rip(); setTimeout(() => sfx.hiss(), 150); this.actors.forEach(x => this.reveal(x)); a.shake(10); }],
            [5.7, () => this.corgJump(this.actors[0])],
            [6.9, () => this.corgJump(this.actors[2])],
            [8.0, () => {
                this.addWalker(3, -1300, -230, true, 0);
                this.addWalker(1, 1300, 220, true, 1);
                this.addWalker(2, -1500, -470, true, 2);
                this.addWalker(4, 1500, 460, true, 3);
                sfx.hiss();
            }],
            [8.4, () => this.corgJump(null, -80)],
            [9.6, () => { this.barrage = { next: 0, count: 0 }; }],
            [12.4, () => this.actors.forEach(x => { if (x.alive) this.vaporize(x); })],
            [12.8, () => { this.corg.state = 'stand'; }],
        ];
        this.beatIdx = 0;
        a.setCameraTarget(new THREE.Vector3(0, -170, a.D * 0.6), new THREE.Vector3(0, -270, 0));
        a.letterbox(true);
        this.done = false;
    }

    addWalker(idx, x, tx, lizardFromStart, lzIdx) {
        const lz = lzIdx != null ? lzIdx : (idx % LIZARD_SKINS.length);
        const human = lizardFromStart ? null : buildWalker(idx);
        const lizard = buildWalker(idx, lz);
        const z = (Math.random() - 0.5) * 120;
        const actor = { human, lizard, x, tx, z, y: GROUND_Y, state: 'walk', alive: true, isLizard: lizardFromStart, vx: 0, vy: 0, spin: 0, flying: false, scale: 1 };
        if (human) this.group.add(human);
        this.group.add(lizard);
        lizard.visible = lizardFromStart;
        this.actors.push(actor);
        return actor;
    }

    reveal(x) {
        if (!x.human) return;
        x.human.visible = false;
        x.lizard.visible = true;
        x.isLizard = true;
        x.state = 'hiss';
        const p = x.human.position;
        const cols = [0xB4BE9C, 0xCF6E5D, 0xB9C3A6, 0x9B5A4E, 0x3F7D69];
        this.api.spawnParticles(p.x, p.y + 110, p.z, cols, 26, 9, true);
        this.api.spawnParticles(p.x, p.y + 100, p.z, [0x6E9F5A, 0x9ACB6A], 12, 6);
    }

    corgJump(target, tx) {
        const c = this.corg;
        const goal = target ? target.x - Math.sign(target.x - c.x) * 70 : tx;
        const T = 0.75;
        c.vx = (goal - c.x) / T;
        c.vy = 900;
        c.air = true;
        c.state = 'jump';
        c.face = goal >= c.x ? 1 : -1;
        c.target = target;
        sfx.jump();
    }

    vaporize(x) {
        if (!x.alive) return;
        x.alive = false;
        x.dying = 0;
        const p = x.lizard.position;
        this.api.spawnParticles(p.x, p.y + 90, p.z, [0xCDEB3C, 0xF7E3A9, 0x6E9F5A, 0xFFFFFF], 22, 10);
    }

    explode(ball) {
        const p = ball.mesh.position;
        sfx.boom();
        this.api.shake(14);
        this.api.spawnParticles(p.x, p.y, p.z, [0xCDEB3C, 0xF7E3A9, 0xFFFFFF, 0xE99467], 30, 12);
        const mat = noOutline(new THREE.MeshBasicMaterial({ color: 0xF4FFB0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
        const fl = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), mat);
        fl.position.copy(p);
        this.group.add(fl);
        this.flashes.push({ mesh: fl, t: 0 });
        for (const x of this.actors) {
            if (x.alive && x.isLizard && Math.abs(x.x - p.x) < 210) this.vaporize(x);
        }
        this.api.flashScreen();
    }

    skip() {
        if (this.done) return;
        this.finish();
    }

    finish() {
        this.done = true;
        this.api.letterbox(false);
        this.api.caption('');
        this.api.scene.remove(this.group);
        this.group.traverse(o => { if (o.isMesh) {} });
        disposeModel(this.group);
        this.api.resetCamera();
        if (this.onDone) this.onDone();
    }

    update(dt) {
        if (this.done) return;
        this.t += dt;
        const t = this.t;
        while (this.beatIdx < this.beats.length && t >= this.beats[this.beatIdx][0]) { this.beats[this.beatIdx][1](); this.beatIdx++; }
        while (this.capIdx < CAPTIONS.length && t >= CAPTIONS[this.capIdx][0]) { this.api.caption(CAPTIONS[this.capIdx][1]); this.capIdx++; }

        // corgi
        const c = this.corg, cm = this.api.corgModel;
        if (c.air) {
            c.vy -= 2400 * dt;
            c.x += c.vx * dt; c.y += c.vy * dt;
            c.state = c.vy > 0 ? 'jump' : 'dive';
            if (c.y <= GROUND_Y) {
                c.y = GROUND_Y; c.air = false; c.state = 'bite'; c.biteT = 0.35;
                if (c.target && c.target.alive) {
                    sfx.bite();
                    const tg = c.target;
                    tg.flying = true; tg.vx = Math.sign(tg.x - c.x) * 700; tg.vy = 650; tg.spin = Math.sign(tg.x - c.x) * -8;
                    this.api.spawnParticles(tg.x, GROUND_Y + 100, tg.z, [0xF7E3A9, 0x6E9F5A], 12, 7);
                    this.api.shake(8);
                }
            }
        } else if (c.biteT > 0) {
            c.biteT -= dt;
            if (c.biteT <= 0) c.state = 'stand';
        }
        cm.visible = true;
        cm.position.set(c.x, c.y, 30);
        cm.rotation.set(0, c.face > 0 ? FACE_RIGHT : Math.PI - FACE_RIGHT, 0);
        cm.userData.update(dt, c.state);

        // walkers / lizards
        for (const x of this.actors) {
            const m = x.isLizard ? x.lizard : x.human;
            if (x.state === 'walk' || (x.isLizard && x.alive && !x.flying && Math.abs(x.tx - x.x) > 4)) {
                const dir = Math.sign(x.tx - x.x);
                if (Math.abs(x.tx - x.x) > 4) { x.x += dir * 260 * dt; x.face = dir; if (x.state !== 'shake') x.state = 'walk'; }
                else if (x.state === 'walk') x.state = x.isLizard ? 'hiss' : 'stand';
            }
            if (x.flying) {
                x.vy -= 2000 * dt; x.x += x.vx * dt; x.y += x.vy * dt;
                if (x.y <= GROUND_Y) { x.y = GROUND_Y; x.flying = false; x.tx = x.x; x.state = 'hiss'; m.rotation.z = 0; }
                else m.rotation.z += x.spin * dt;
            }
            if (!x.alive) {
                x.dying += dt;
                const s = Math.max(0, 1 - x.dying * 2.5);
                m.scale.setScalar(s);
                m.rotation.y += dt * 20;
                if (s <= 0) m.visible = false;
            }
            const face = x.face != null ? x.face : Math.sign(-x.x);
            for (const mm of [x.human, x.lizard]) {
                if (!mm) continue;
                mm.position.set(x.x, x.y, x.z);
                if (x.alive) mm.rotation.y = face > 0 ? FACE_RIGHT : FACE_LEFT;
            }
            if (x.state === 'shake') m.position.x += Math.sin(t * 80) * 3;
            const st = x.state === 'stand' ? 'stand' : x.state;
            m.userData.update(dt, st === 'stand' ? 'idle' : st);
        }

        // tennis-ball barrage
        if (this.barrage && this.barrage.count < 22 && t >= 9.6 + this.barrage.next) {
            this.barrage.next += 0.12;
            this.barrage.count++;
            const targets = this.actors.filter(x => x.alive && x.isLizard);
            const tx = targets.length && Math.random() < 0.7 ? targets[Math.floor(Math.random() * targets.length)].x + (Math.random() - 0.5) * 120 : (Math.random() - 0.5) * 1800;
            const mesh = buildTennisBall(16);
            mesh.position.set(tx + 200, 900 + Math.random() * 300, (Math.random() - 0.5) * 160);
            this.group.add(mesh);
            this.balls.push({ mesh, vx: -160, vy: -500, bounces: 0, life: 0, fuse: 1 + Math.floor(Math.random() * 2) });
            if (this.barrage.count % 3 === 0) sfx.thwack();
        }
        for (const b of this.balls) {
            if (b.dead) continue;
            b.life += dt;
            b.vy -= 1800 * dt;
            b.mesh.position.x += b.vx * dt;
            b.mesh.position.y += b.vy * dt;
            b.mesh.rotation.z -= dt * 10;
            if (b.mesh.position.y <= GROUND_Y + 16) {
                b.mesh.position.y = GROUND_Y + 16;
                b.vy = Math.abs(b.vy) * 0.6;
                b.vx = (Math.random() - 0.5) * 500;
                b.bounces++;
                sfx.thwack();
                if (b.bounces > b.fuse) { b.dead = true; b.mesh.visible = false; this.explode(b); }
            }
        }
        for (const f of this.flashes) {
            f.t += dt;
            const s = 30 + f.t * 900;
            f.mesh.scale.setScalar(s);
            f.mesh.material.opacity = Math.max(0, 0.9 - f.t * 2.2);
            if (f.mesh.material.opacity <= 0) f.mesh.visible = false;
        }
        if (t > 12.6) this.api.setCameraTarget(new THREE.Vector3(0, -120, this.api.D * 0.72), new THREE.Vector3(0, -230, 0));
        if (t >= ACTION_LENGTH) this.finish();
    }
}
