import { Link } from 'react-router-dom';
import { useLandingBreakpoint } from '../../hooks/useBreakpoint';

// Client reference, Dec 2026: sunlit living room with a cognac leather armchair.
const IMG_SRC    = '/images/v5/hero-living-room-daylight-1915.webp';
const IMG_SRCSET = '/images/v5/hero-living-room-daylight-960.webp 960w, /images/v5/hero-living-room-daylight-1915.webp 1915w';
const IMG_ALT    = 'Sunlit living room with a cognac leather armchair, two wood coffee tables and lamps on a bookshelf, a coffee table and a cream stone console';
const SERIF   = "'Canela', 'Cormorant Garamond', Georgia, serif";
const MOCHA   = '#5B4632';

// Solid mocha call-to-action used across the reference (176x44, 13px/600).
const ctaStyle = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box', width: 176, maxWidth: '100%', height: 44, padding: '0 16px', background: MOCHA, color: '#FFFFFF', borderRadius: 3, fontSize: 13, fontWeight: 600, lineHeight: 1.4, letterSpacing: '.1px', textDecoration: 'none', whiteSpace: 'nowrap', transition: 'background .2s' };
const hoverOn  = e => { e.currentTarget.style.background = '#2B2016'; };
const hoverOff = e => { e.currentTarget.style.background = MOCHA; };

// Mirrors the reference's .scene-hero rules: the photo keeps a 1915:821 ratio above 760px
// (14:9, cropped from the right, on phones); the copy sits over it (left 5%, vertically
// centred) above 760px and drops below it on phones. All text is mocha. Sizes use the reference's clamp() expressions.
export default function HeroSection() {
  const bp = useLandingBreakpoint();
  const m = bp.isMobile, t = bp.isTablet;

  const h1 = {
    fontFamily: SERIF, fontWeight: 300, lineHeight: 1.03, letterSpacing: '-1.7px', color: MOCHA,
    fontSize: m ? 'clamp(46px, 10.925vw, 71.3px)' : t ? 'clamp(40.25px, 5.29vw, 56.35px)' : 'clamp(43.7px, 5.29vw, 87.4px)',
    margin: m ? '20px 0 17px' : t ? '14px 0' : 'clamp(16px, 1.8vw, 30px) 0 clamp(12px, 1.5vw, 24px)',
  };
  const p = {
    margin: 0, lineHeight: m ? 1.7 : 1.6,
    fontSize: m ? 17 : t ? 18 : 'clamp(18px, 1.6vw, 23px)',
    maxWidth: m ? 'none' : 540,
    color: MOCHA,
  };
  const copy = m
    ? { position: 'relative', padding: '32px 6%' }
    : { position: 'absolute', top: '50%', left: t ? '4%' : '5%', width: t ? '60%' : '57%', transform: 'translateY(-50%)' };

  return (
    <section style={{ position: 'relative', width: '100%', overflow: 'hidden', isolation: 'isolate', background: '#FDF9F1' }}>
      <img src={IMG_SRC} srcSet={IMG_SRCSET} sizes="100vw" width="1915" height="821" alt={IMG_ALT} loading="eager" fetchPriority="high" decoding="async"
        style={{ display: 'block', width: '100%', height: 'auto', aspectRatio: m ? '14 / 9' : '1915 / 821', objectFit: 'cover', objectPosition: m ? 'right center' : 'center bottom' }} />
      <div style={{ ...copy, boxSizing: 'border-box', color: MOCHA }}>
        <h1 style={h1}>From India<br /><span>with intention</span></h1>
        <p style={p}>Your next bestsellers start here.</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: m ? 20 : t ? 16 : 24, flexWrap: m ? 'wrap' : 'nowrap', marginTop: m ? 22 : t ? 16 : 'clamp(18px, 2vw, 32px)' }}>
          <Link className="gx-btn-gold" to="/products" style={ctaStyle} onMouseEnter={hoverOn} onMouseLeave={hoverOff}>Explore wholesale</Link>
        </div>
      </div>
    </section>
  );
}
