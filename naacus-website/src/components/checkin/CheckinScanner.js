import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { makeStyles, shorthands } from '@fluentui/react-components';
import { numberFromScan } from '../../data/checkin2027';

// Full-screen camera for the check-in app (approved mockup "Scan inside the app"). Uses the
// browser's BarcodeDetector where there is one (Chrome on Android), otherwise jsQR (iPhone).
// onFound(number) when a NAACUS check-in code is read; onFail('blocked' | 'missing') when the
// camera can't be used; onClose() for Cancel, Escape or "No code? Search by name".

const SCAN_MS = 140;

const useStyles = makeStyles({
  overlay: {
    position: 'fixed', inset: 0, zIndex: 2000, backgroundColor: '#1c1c1c', color: '#ffffff',
    display: 'flex', flexDirection: 'column', alignItems: 'center',
  },
  top: { width: '100%', boxSizing: 'border-box', display: 'flex', justifyContent: 'space-between', alignItems: 'center', ...shorthands.padding('12px', '16px') },
  title: { fontFamily: 'var(--font-sans)', fontSize: '17px', fontWeight: 600, color: '#ffffff', ...shorthands.margin(0) },
  close: {
    minWidth: '44px', minHeight: '44px', ...shorthands.border('none'), backgroundColor: 'transparent', color: '#ffffff', fontSize: '24px', cursor: 'pointer',
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--sun-300)' },
  },
  stage: { position: 'relative', flexGrow: 1, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', ...shorthands.overflow('hidden') },
  video: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' },
  frame: {
    position: 'relative', width: 'min(70vw, 280px)', aspectRatio: '1 / 1', ...shorthands.border('4px', 'solid', 'var(--sun-300)'),
    ...shorthands.borderRadius('20px'), boxShadow: '0 0 0 100vmax rgba(0,0,0,0.45)',
  },
  bottom: { width: '100%', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center', ...shorthands.gap('12px'), ...shorthands.padding('16px', '20px', '28px') },
  tip: { backgroundColor: 'rgba(255,255,255,0.95)', color: '#111111', ...shorthands.borderRadius('14px'), ...shorthands.padding('10px', '14px'), fontSize: '15px', maxWidth: '320px', textAlign: 'center', ...shorthands.margin(0) },
  wrong: { backgroundColor: '#fde7e9', color: '#8a1c12' },
  link: {
    minHeight: '44px', ...shorthands.border('none'), backgroundColor: 'transparent', color: '#ffffff', textDecorationLine: 'underline', fontSize: '15px', cursor: 'pointer',
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--sun-300)' },
  },
  cancel: {
    width: '100%', maxWidth: '360px', minHeight: '52px', ...shorthands.borderRadius('999px'), ...shorthands.border('none'), backgroundColor: '#ffffff',
    color: 'var(--blue-950)', fontWeight: 700, fontSize: '16px', cursor: 'pointer',
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--sun-300)', outlineOffset: '3px' },
  },
});

export default function CheckinScanner({ onFound, onFail, onClose, onSearch }) {
  const { t } = useTranslation();
  const k = (key) => t(`checkin2027.${key}`);
  const styles = useStyles();
  const videoRef = useRef(null);
  const cancelRef = useRef(null);
  const [wrong, setWrong] = useState(false);

  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    let stream = null;
    let timer = null;
    let stopped = false;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) { onFail('missing'); return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      } catch (error) {
        onFail(error?.name === 'NotAllowedError' || error?.name === 'SecurityError' ? 'blocked' : 'missing');
        return;
      }
      if (stopped) { stream.getTracks().forEach((track) => track.stop()); return; }
      const video = videoRef.current;
      video.srcObject = stream;
      await video.play().catch(() => {});
      let detect;
      if ('BarcodeDetector' in window) {
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        detect = async () => (await detector.detect(video))[0]?.rawValue || null;
      } else {
        const { default: jsQR } = await import('jsqr');
        detect = async () => {
          const w = video.videoWidth; const h = video.videoHeight;
          if (!w || !h) return null;
          const scale = Math.min(1, 640 / Math.max(w, h));
          canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          return jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })?.data || null;
        };
      }
      const tick = async () => {
        if (stopped) return;
        const text = await detect().catch(() => null);
        if (text) {
          const number = numberFromScan(text);
          if (number) { onFound(number); return; }
          setWrong(true);
        }
        timer = window.setTimeout(tick, SCAN_MS);
      };
      tick();
    })();

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      if (stream) stream.getTracks().forEach((track) => track.stop());
    };
  }, [onFound, onFail]);

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-labelledby="scan-title">
      <div className={styles.top}>
        <h2 id="scan-title" className={styles.title}>{k('scanTitle')}</h2>
        <button type="button" className={styles.close} aria-label={k('scanCancel')} onClick={onClose}>✕</button>
      </div>
      <div className={styles.stage}>
        <video ref={videoRef} className={styles.video} playsInline muted aria-hidden="true" />
        <div className={styles.frame} aria-hidden="true" />
      </div>
      <div className={styles.bottom}>
        <p className={`${styles.tip} ${wrong ? styles.wrong : ''}`} role="status">{wrong ? k('scanWrong') : k('scanTip')}</p>
        <button type="button" className={styles.link} onClick={onSearch}>{k('scanSearch')}</button>
        <button type="button" ref={cancelRef} className={styles.cancel} onClick={onClose}>{k('scanCancel')}</button>
      </div>
    </div>
  );
}
