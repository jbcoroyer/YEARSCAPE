import { useEffect, useRef, type PointerEvent } from 'react';
import { runtime, wake } from '../../lib/runtime';

const WAKE_SECONDS = 0.5;

/** Manette de la promenade. Elle écrit dans `runtime.touch` sans passer par React. */
export default function Joystick() {
  const base = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const held = useRef<{ pointer: number; timer: number } | null>(null);

  const release = () => {
    if (held.current) window.clearInterval(held.current.timer);
    held.current = null;
    runtime.touch.x = 0;
    runtime.touch.y = 0;
    base.current?.removeAttribute('data-held');
    if (knob.current) knob.current.style.transform = '';
    wake(WAKE_SECONDS);
  };

  useEffect(() => {
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('blur', release);
      release();
    };
  }, []);

  const push = (event: PointerEvent) => {
    if (held.current?.pointer !== event.pointerId || !base.current || !knob.current) return;
    const box = base.current.getBoundingClientRect();
    const travel = box.width * 0.34;
    let x = (event.clientX - box.left - box.width / 2) / travel;
    let y = (event.clientY - box.top - box.height / 2) / travel;
    const length = Math.hypot(x, y);
    if (length > 1) {
      x /= length;
      y /= length;
    }
    runtime.touch.x = x;
    runtime.touch.y = -y;
    knob.current.style.transform = `translate(${x * travel}px, ${y * travel}px)`;
    wake(WAKE_SECONDS);
  };

  return (
    <div
      ref={base}
      className="joystick"
      data-testid="manette"
      role="img"
      aria-label="Manette de marche"
      onContextMenu={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        if (held.current) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        // Un pouce immobile n'envoie plus d'événements, mais le visiteur doit continuer à marcher.
        held.current = { pointer: event.pointerId, timer: window.setInterval(() => wake(WAKE_SECONDS), 250) };
        base.current?.setAttribute('data-held', '');
        push(event);
      }}
      onPointerMove={push}
      onPointerUp={(event) => held.current?.pointer === event.pointerId && release()}
      onPointerCancel={release}
      onLostPointerCapture={(event) => held.current?.pointer === event.pointerId && release()}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path d="M50 8l5 7H45zM50 92l5-7H45zM8 50l7-5v10zM92 50l-7-5v10z" />
      </svg>
      <div ref={knob} className="joystick-knob" />
    </div>
  );
}
