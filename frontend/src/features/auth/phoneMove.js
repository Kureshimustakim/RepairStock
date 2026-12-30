import { lessMotion } from '@/shared/lib/motion';
import { setBars } from '@/shared/lib/theme';

/* How the login goes and comes. Signing in: the parts close up, the phone turns to the
 * owner and comes so near that its screen is the whole screen. That is the picture the app
 * starts with (StartingUp in App.jsx); it fades, and the app is there. Signed out: the same
 * picture is a phone again, and it comes apart.
 *
 * Only the closed phone is described here. In its parts it is in index.css (.parts), and
 * each movement runs from there or back to it. */

const TURN = 'cubic-bezier(0.55, 0, 0.15, 1)';
const GONE = { opacity: 0 };
const SHUT = [0, 8, 15, 21]; // how high the four layers lie then

/** The closed phone with its screen as big as the window, or null without room for the drawing. */
function closedPhone(page) {
    const unit = parseFloat(getComputedStyle(page.querySelector('.parts-layer')).width) / 168;
    if (!unit) return null;
    const room = page.querySelector('.login-phone').getBoundingClientRect();
    const { clientWidth: w, clientHeight: h } = page;
    const near = (1.08 * Math.max(w / 168, h / 344)) / unit; // 1.08: its round corners are outside
    const x = w / 2 - (room.left + room.width / 2);
    const y = h / 2 - (room.top + room.height / 2 + 92 * unit); // .parts stands 92 below the middle
    page.style.setProperty('--mark', `${64 / near}px`); // as big as in StartingUp
    return {
        turn: { transform: `translate3d(${x}px, ${y}px, 0) scale3d(${near}, ${near}, ${near}) rotateX(0deg) rotateZ(0deg)` },
        layer: (i) => ({ transform: `translateZ(${SHUT[i] * unit}px)` }),
    };
}

/** steps: [which pieces, their look, from (ms), to (ms), curve]. `away`: into that look, else out of it. */
function play(page, steps, away) {
    const runs = steps.flatMap(([which, look, from, to, easing = 'linear']) => (
        [...(which === 'all' ? [page] : page.querySelectorAll(which))].map((piece, i) => {
            const there = typeof look === 'function' ? look(i) : look;
            return piece.animate([away ? there : { ...there, offset: 0 }],
                { delay: from, duration: to - from, easing, fill: away ? 'forwards' : 'backwards' });
        })
    ));
    return () => runs.forEach((run) => run.cancel());
}

/** Signing in. `done`: nothing of the login is left to see. Gives a function that stops it. */
export function closeUp(page, done) {
    const phone = lessMotion() ? null : closedPhone(page);
    const [seen, end] = phone ? [840, 1000] : [0, 180]; // the app shows from `seen` on
    const stop = play(page, phone ? [
        ['.parts-line', GONE, 0, 120],
        ['.login-form, .login-foot', GONE, 0, 200],
        ['.parts-layer', phone.layer, 0, 420, 'cubic-bezier(0.6, 0, 0.2, 1)'],
        ['.login-shop', GONE, 120, 320],
        ['.parts-turn', phone.turn, 330, 850, TURN],
        ['.parts-screen', { opacity: 1 }, 400, 560],
        ['all', GONE, seen, end],
    ] : [['all', GONE, seen, end]], true);
    page.style.overflow = 'hidden';
    const timers = [
        setTimeout(() => setBars('page'), seen * 0.9),
        // Until then a tap lands on the login: nobody opens something of the app they can't see yet
        setTimeout(() => { page.style.pointerEvents = 'none'; }, seen),
        setTimeout(done, end),
    ];
    return () => {
        timers.forEach(clearTimeout);
        page.style.overflow = '';
        page.style.pointerEvents = '';
        stop();
    };
}

/** Signed out, or opened without being signed in. The form is there early: it can be
 * filled in while the phone is still moving. */
export function openUp(page) {
    const phone = lessMotion() ? null : closedPhone(page);
    if (!phone) {
        setBars('login');
        return undefined;
    }
    const stop = play(page, [
        ['.parts-turn', phone.turn, 0, 560, TURN],
        ['.parts-screen', { opacity: 1 }, 220, 380],
        ['.login-shop, .login-form, .login-foot', GONE, 260, 460],
        ['.parts-layer', phone.layer, 380, 860, 'cubic-bezier(0.4, 0, 0.1, 1)'],
        ['.parts-line', GONE, 760, 900],
    ], false);
    page.style.overflow = 'hidden';
    const timers = [
        setTimeout(() => setBars('login'), 160),
        setTimeout(() => { page.style.overflow = ''; }, 900),
    ];
    return () => {
        timers.forEach(clearTimeout);
        page.style.overflow = '';
        stop();
    };
}

/** The phone's keyboard takes a big part of the screen in one step. The drawing does not
 * jump to its smaller size, it glides there together with the keyboard (as .kb-follow does). */
export function glide(room) {
    const parts = room.firstElementChild;
    const look = () => ({ w: room.clientWidth, h: room.clientHeight, y: parts.offsetTop, size: parts.lastElementChild.firstElementChild.offsetWidth });
    let was = look();
    const watch = new ResizeObserver(() => {
        const now = look();
        if (Math.abs(now.h - was.h) > 80 && now.w === was.w && now.size && was.size && !lessMotion()) {
            parts.animate([{ transform: `translateY(${was.y - now.y}px) scale(${was.size / now.size})` }, { transform: 'none' }],
                { duration: 280, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
        }
        was = now;
    });
    watch.observe(room);
    return () => watch.disconnect();
}
