import { useLayoutEffect, useRef } from 'react';
import { BrandMark } from '@/shared/components';
import { glide } from '@/features/auth/phoneMove';

/* The login's drawing: a phone in its parts. Four flat pictures, each 168 wide and 344
 * high; index.css (.parts) lays them one above the other and has their colours. */

const paint = (colour) => `var(--art-${colour})`;

/** Plain boxes: [x, y, width, height, round corner, colour] */
const boxes = (list) => list.map(([x, y, width, height, rx, colour]) => (
    <rect key={`${x} ${y}`} {...{ x, y, width, height, rx }} fill={paint(colour)} />
));

const dots = (list, r, colour) => list.map(([cx, cy]) => <circle key={`${cx} ${cy}`} {...{ cx, cy, r }} fill={paint(colour)} />);

/** The inside of the back: two holes for the cameras, the coil for wireless charging. */
const back = (
    <>
        <rect width="168" height="344" rx="28" fill={paint('blue')} />
        <rect x="7" y="7" width="154" height="330" rx="22" fill="none" stroke={paint('line')} strokeWidth="1.4" />
        <rect x="17" y="17" width="56" height="92" rx="17" fill={paint('deep')} />
        {dots([[45, 42], [45, 82]], 14, 'ground')}
        {[52, 44, 36, 28].map((r) => <circle key={r} cx="84" cy="206" r={r} fill="none" stroke={paint('gold')} strokeWidth="2.6" />)}
    </>
);

const camera = (y) => (
    <g key={y}>
        <circle cx="39" cy={y} r="15" fill={paint('ink')} stroke={paint('steel')} strokeWidth="2.4" />
        <circle cx="39" cy={y} r="6.3" fill={paint('line')} />
    </g>
);

/** The frame: cameras and main board at the top, the battery, a small board beside it,
 * the charging port and the speaker at the bottom. */
const frame = (
    <>
        <rect width="168" height="344" rx="28" fill={paint('silver')} />
        <rect x="5" y="5" width="158" height="334" rx="23" fill={paint('deep')} />
        <path d="M14 30a16 16 0 0 1 16-16h108a16 16 0 0 1 16 16v66H84v18H14z" fill={paint('blue')} />
        {[40, 80].map(camera)}
        {boxes([
            [72, 26, 34, 34, 4, 'line'], [78, 32, 22, 22, 3, 'brass'], [114, 26, 30, 16, 2, 'steel'], [114, 48, 14, 12, 2, 'gold'],
            [134, 48, 10, 22, 2, 'steel'], [72, 68, 26, 16, 2, 'steel'], [106, 70, 20, 14, 2, 'line'],
            [66, 110, 88, 166, 9, 'gold'], [14, 122, 42, 154, 8, 'blue'],
            [22, 132, 26, 30, 4, 'line'], [22, 172, 26, 10, 2, 'steel'], [22, 190, 12, 22, 2, 'gold'], [38, 190, 10, 22, 2, 'steel'],
            [14, 286, 140, 44, 14, 'blue'],
        ])}
        <rect x="66" y="110" width="88" height="15" rx="7" fill={paint('brass')} />
        <polygon points="110,170 134,216 86,216" fill={paint('print')} />
        <path d="M80 246h60M80 256h38" stroke={paint('print')} strokeWidth="3" opacity="0.55" />
        <path d="M35 222v46" stroke={paint('gold')} strokeWidth="7" />
        <rect x="66" y="300" width="36" height="16" rx="8" fill={paint('ink')} stroke={paint('steel')} strokeWidth="2" />
        {dots([[118, 308], [128, 308], [138, 308]], 3, 'ink')}
        {dots([[20, 112], [150, 104], [26, 308], [60, 118]], 3, 'silver')}
    </>
);

const display = (
    <>
        <rect width="168" height="344" rx="28" fill={paint('ink')} />
        <rect x="5" y="5" width="158" height="334" rx="23" fill={paint('screen')} stroke={paint('edge')} />
        <polygon points="84,128 124,204 44,204" fill="none" stroke={paint('gold')} strokeWidth="2" />
        <rect x="62" y="322" width="44" height="17" rx="3" fill={paint('brass')} />
    </>
);

const glass = (
    <>
        <rect x="0.8" y="0.8" width="166.4" height="342.4" rx="27.4" fill={paint('glass')} stroke={paint('rim')} strokeWidth="1.6" />
        <path d="M96 1h44L28 343H1V292z" fill={paint('shine')} />
        <circle cx="84" cy="18" r="5" fill="none" stroke={paint('rim')} strokeWidth="1.6" />
    </>
);

export default function PhoneParts() {
    const room = useRef(null);
    useLayoutEffect(() => glide(room.current), []);
    return (
        <div ref={room} className="login-phone" aria-hidden="true">
            <div className="parts">
                <i className="parts-line" />
                <i className="parts-line" />
                <div className="parts-turn">
                    {Object.entries({ back, frame, display, glass }).map(([name, picture]) => (
                        <div key={name} className="parts-layer"><svg viewBox="0 0 168 344">{picture}</svg></div>
                    ))}
                    {/* Its lit screen: the picture the app starts with */}
                    <div className="parts-screen"><BrandMark className="parts-mark" /></div>
                </div>
            </div>
        </div>
    );
}
