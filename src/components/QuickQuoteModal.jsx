import { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { X } from 'lucide-react';
import { api } from '../services/api';
import { toggleLogin } from '../features/auth/authSlice';
import { COUNTRY_CODES } from '../pages/site/contact/countryCodes';

// "Get wholesale pricing" for visitors without an account: a short form on the product page.
// It goes through the Contact us enquiry endpoint (saved, team emailed, listed under Admin >
// Enquiries) with the product attached. Creating an account is offered afterwards, not required.
const INK = '#5B4632';
const MUTED = '#79634E';
const SERIF = "'Canela', 'Cormorant Garamond', Georgia, serif";
const SANS = "'DM Sans', system-ui, sans-serif";
const CONSENT_TEXT = 'I hereby provide my authorization to Globrixa to initiate telephonic communication.';

const CSS = `
.gx-qq-back{position:fixed;inset:0;z-index:3000;background:rgba(43,32,22,.55);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;animation:gxQqFade .18s ease}
.gx-qq{position:relative;width:100%;max-width:520px;max-height:calc(100dvh - 32px);overflow-y:auto;scrollbar-width:none;-ms-overflow-style:none;background:#F3E8D8;border-radius:14px;box-shadow:0 24px 60px rgba(43,32,22,.3);padding:30px 30px 26px;box-sizing:border-box;font-family:${SANS};color:${INK};animation:gxQqUp .22s ease}
.gx-qq::-webkit-scrollbar{display:none}
.gx-qq h2{margin:0 36px 6px 0;font-family:${SERIF};font-weight:300;font-size:32px;line-height:1.1;letter-spacing:-.5px}
.gx-qq-sub{margin:0 0 18px;font-size:13.5px;line-height:1.6;color:${MUTED}}
.gx-qq-product{display:flex;align-items:center;gap:12px;padding:10px;margin:0 0 18px;border:1px solid #E3D5C1;border-radius:8px;background:#fff}
.gx-qq-product img{width:52px;height:64px;object-fit:cover;border-radius:5px;flex:none;background:#F0E6D6}
.gx-qq-product span{font-size:13px;font-weight:500;line-height:1.45}
.gx-qq-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px 12px}
.gx-qq-grid .wide{grid-column:1/-1}
.gx-qq label{display:block;font-size:12.5px;font-weight:500;color:${INK}}
.gx-qq label em{font-style:normal;font-weight:400;color:${MUTED}}
.gx-qq-phone{display:grid;grid-template-columns:minmax(130px,.8fr) minmax(0,1.4fr);gap:12px}
.gx-qq select{display:block;width:100%;box-sizing:border-box;margin-top:6px;padding:11px 10px;border:1px solid #D9C7AE;border-radius:6px;background:#fff;color:${INK};font:15px/1.4 ${SANS};outline:none;cursor:pointer}
.gx-qq select:focus{border-color:#C8792C;box-shadow:0 0 0 3px rgba(200,121,44,.15)}
.gx-qq input,.gx-qq textarea{display:block;width:100%;box-sizing:border-box;margin-top:6px;padding:11px 12px;border:1px solid #D9C7AE;border-radius:6px;background:#fff;color:${INK};font:15px/1.4 ${SANS};outline:none}
.gx-qq textarea{min-height:84px;resize:vertical}
.gx-qq input:focus,.gx-qq textarea:focus{border-color:#C8792C;box-shadow:0 0 0 3px rgba(200,121,44,.15)}
.gx-qq-consent{display:flex!important;gap:10px;align-items:flex-start;font-weight:400!important;font-size:12.5px!important;line-height:1.55;color:${MUTED}!important}
.gx-qq-consent input{width:16px;height:16px;margin:2px 0 0;flex:none;accent-color:${INK}}
.gx-qq-send{display:flex;align-items:center;justify-content:center;width:100%;height:50px;margin-top:18px;border:0;border-radius:3px;background:${INK};color:#FDF9F1;font:600 15px ${SANS};cursor:pointer;transition:background .15s,color .15s}
.gx-qq-send:hover,.gx-qq-send:focus-visible{background:#F4D9A0;color:${INK}}
.gx-qq-send:disabled{opacity:.7;cursor:default}
.gx-qq-alt{margin:14px 0 0;text-align:center;font-size:13px;color:${MUTED}}
.gx-qq-alt button{background:none;border:0;padding:0;color:${INK};font:inherit;font-weight:600;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.gx-qq-error{margin:14px 0 0;padding:10px 12px;border-radius:6px;background:#FBE9E4;color:#8A2E1C;font-size:13px;line-height:1.5}
.gx-qq-close{position:absolute;top:16px;right:16px;width:36px;height:36px;display:grid;place-items:center;border:0;border-radius:50%;background:transparent;color:${INK};cursor:pointer}
.gx-qq-close:hover{background:#E8D9C3}
.gx-qq-close:focus-visible,.gx-qq-alt button:focus-visible,.gx-qq-send:focus-visible{outline:2px solid #C8792C;outline-offset:3px}
.gx-qq-hp{position:absolute!important;left:-9999px!important;width:1px;height:1px;overflow:hidden}
@keyframes gxQqFade{from{opacity:0}}
@keyframes gxQqUp{from{opacity:0;transform:translateY(12px)}}
@media(max-width:560px){.gx-qq{padding:24px 18px 20px}.gx-qq h2{font-size:27px}.gx-qq-grid{grid-template-columns:1fr}}
@media(prefers-reduced-motion:reduce){.gx-qq-back,.gx-qq{animation:none}}
`;

export default function QuickQuoteModal({ product, image, onClose }) {
  const dispatch = useDispatch();
  const formRef = useRef(null);
  const firstRef = useRef(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [consent, setConsent] = useState(false);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  // Escape closes; the page behind doesn't scroll; focus starts in the form and returns afterwards.
  useEffect(() => {
    const prevFocus = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    firstRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') closeRef.current(); };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.();
    };
  }, []);

  const openAccount = (intent) => { onClose(); dispatch(toggleLogin(intent ? { show: true, intent } : true)); };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (sending || !formRef.current.reportValidity()) return;
    const d = new FormData(formRef.current);
    const v = (k) => String(d.get(k) || '').trim();
    const national = v('phone');
    const code = v('countryCode').split('|')[0];
    const phone = national ? (national.startsWith('+') ? national : `${code} ${national}`) : '';
    setSending(true); setError('');
    try {
      await api.sendContactEnquiry({
        name: v('name'), company: v('company'), email: v('email'), phone,
        quantity: v('quantity'), message: v('message'), call_consent: consent,
        product_id: product.id, website: v('website'),
      });
      setSent(true);
    } catch (err) {
      setError(`${err?.message || 'Your request could not be sent.'} You can also email support@globrixa.com.`);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="gx-qq-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <style>{CSS}</style>
      <div className="gx-qq" role="dialog" aria-modal="true" aria-labelledby="gx-qq-title">
        <button type="button" className="gx-qq-close" onClick={onClose} aria-label="Close"><X size={20} /></button>

        {sent ? (
          <div role="status" aria-live="polite">
            <h2 id="gx-qq-title">Thank you, request received.</h2>
            <p className="gx-qq-sub">Our team will send you wholesale pricing for <strong>{product.name}</strong>, usually within one working day.</p>
            <button type="button" className="gx-qq-send" onClick={() => openAccount('register')}>Create a free account to track your quotes</button>
            <p className="gx-qq-alt"><button type="button" onClick={onClose}>Continue browsing</button></p>
          </div>
        ) : (
          <>
            <h2 id="gx-qq-title">Get Wholesale Pricing</h2>
            <p className="gx-qq-sub">Tell us what you need and we&rsquo;ll send you a quote. No account needed.</p>
            <div className="gx-qq-product">
              {image && <img src={image} alt="" />}
              <span>{product.name}</span>
            </div>
            <form ref={formRef} onSubmit={onSubmit} noValidate={false}>
              <div className="gx-qq-grid">
                <label>Your name<input ref={firstRef} name="name" autoComplete="name" required maxLength={80} /></label>
                <label>Company name<input name="company" autoComplete="organization" required maxLength={120} /></label>
                <label className="wide">Email<input name="email" type="email" autoComplete="email" inputMode="email" required maxLength={254} /></label>
                <div className="wide gx-qq-phone">
                  <label>Country code
                    <select name="countryCode" autoComplete="tel-country-code" defaultValue="+1|United States">
                      {COUNTRY_CODES.map(([code, country]) => <option key={`${code}|${country}`} value={`${code}|${country}`}>{`${code} · ${country}`}</option>)}
                    </select>
                  </label>
                  <label>Phone {!consent && <em>(optional)</em>}<input name="phone" type="tel" autoComplete="tel-national" inputMode="tel" required={consent} maxLength={20} pattern="\+?[0-9 \(\)\-]{4,20}" placeholder="Phone number" /></label>
                </div>
                <label className="wide">Quantity needed<input name="quantity" required maxLength={60} placeholder="e.g. 100 pieces" /></label>
                <label className="wide">Anything else? <em>(optional)</em><textarea name="message" maxLength={2000} placeholder="Finish, size, customisation, delivery country…" /></label>
                <label className="wide gx-qq-consent"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />{CONSENT_TEXT}</label>
              </div>
              <label className="gx-qq-hp" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
              {error && <p className="gx-qq-error" role="alert">{error}</p>}
              <button type="submit" className="gx-qq-send" disabled={sending}>{sending ? 'Sending…' : 'Send request'}</button>
            </form>
            <p className="gx-qq-alt">Already have an account? <button type="button" onClick={() => openAccount()}>Sign in</button></p>
          </>
        )}
      </div>
    </div>
  );
}
