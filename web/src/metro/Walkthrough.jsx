import { useLayoutEffect, useRef, useState } from 'react';
import './walkthrough.css';

const steps = [
  {
    anchor: 'lines',
    title: 'Choose a line',
    description: 'Select Red, Green, or Blue to highlight it on the map and narrow the station list.',
  },
  {
    anchor: 'map',
    title: 'Explore the map',
    description: 'Select a station ring to see its timetable. Double rings mark interchanges. Use the map controls to zoom or reset the view.',
  },
  {
    anchor: 'timetable',
    title: 'Watch the timetable',
    description: 'Drag the time slider or play the schedule at 60×. Select Now to return to the current time, or turn off Show trains to keep just the stations and lines.',
  },
  {
    anchor: 'stations',
    title: 'Look up departures',
    description: 'Find a station by name, then see upcoming departures by destination. Use “View another time” to check a different time in IST.',
  },
];

function clamp(value, min, max) {
  return Math.max(min, Math.min(value, max));
}

function measureStep(anchor, card) {
  const margin = 10;
  const gap = 12;
  const width = document.documentElement.clientWidth;
  const height = window.innerHeight;
  const rect = anchor.getBoundingClientRect();
  const left = clamp(rect.left - 5, margin, width - margin);
  const right = clamp(rect.right + 5, margin, width - margin);
  const top = clamp(rect.top - 5, margin, height - margin);
  const bottom = clamp(rect.bottom + 5, margin, height - margin);
  if (right <= left || bottom <= top) return null;

  const cardWidth = card.offsetWidth;
  const cardHeight = card.offsetHeight;
  const maxLeft = width - cardWidth - margin;
  const maxTop = height - cardHeight - margin;
  const alignedLeft = clamp(left, margin, maxLeft);
  const alignedTop = clamp(top + 14, margin, maxTop);
  let cardPosition;
  if (right + gap <= maxLeft) {
    cardPosition = { left: right + gap, top: alignedTop };
  } else if (left - gap - cardWidth >= margin) {
    cardPosition = { left: left - gap - cardWidth, top: alignedTop };
  } else if (bottom + gap <= maxTop) {
    cardPosition = { left: alignedLeft, top: bottom + gap };
  } else if (top - gap - cardHeight >= margin) {
    cardPosition = { left: alignedLeft, top: top - gap - cardHeight };
  } else {
    cardPosition = { left: maxLeft, top: top > height - bottom ? margin : maxTop };
  }
  return { highlight: { left, top, width: right - left, height: bottom - top }, cardPosition };
}

export default function Walkthrough({ onClose, onShow, helpButton }) {
  const [index, setIndex] = useState(0);
  const [position, setPosition] = useState(null);
  const dialog = useRef(null);
  const card = useRef(null);
  const next = useRef(null);
  const step = steps[index];
  const last = index === steps.length - 1;

  useLayoutEffect(() => {
    const element = dialog.current;
    const opener = helpButton.current;
    element.showModal();
    onShow();
    next.current.focus({ preventScroll: true });
    return () => {
      element.close();
      opener?.focus();
    };
  }, [helpButton, onShow]);

  useLayoutEffect(() => {
    const anchor = document.querySelector(`[data-tour="${step.anchor}"]`);
    const tip = card.current;
    if (!anchor) {
      setPosition(null);
      return;
    }
    const rect = anchor.getBoundingClientRect();
    if (rect.top < 10 || rect.bottom > window.innerHeight - 10) {
      anchor.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    }
    const measure = () => setPosition(measureStep(anchor, tip));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(anchor);
    observer.observe(tip);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [step.anchor]);

  function containTab(event) {
    if (event.key !== 'Tab') return;
    const buttons = dialog.current.querySelectorAll('button:not(:disabled)');
    const boundary = event.shiftKey ? buttons[0] : buttons[buttons.length - 1];
    if (document.activeElement !== boundary) return;
    event.preventDefault();
    (event.shiftKey ? buttons[buttons.length - 1] : buttons[0]).focus();
  }

  return (
    <dialog
      ref={dialog} className={position ? 'tour-dialog' : 'tour-dialog tour-dialog-centered'}
      aria-labelledby="tour-title" aria-describedby="tour-description" onKeyDown={containTab}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
    >
      {position && <div className="tour-spotlight" aria-hidden="true" style={position.highlight} />}
      <div ref={card} className="tour-card" style={position?.cardPosition}>
        <div className="tour-top">
          <span className="tour-progress" aria-live="polite">Step {index + 1} of {steps.length}</span>
          <button type="button" className="tour-skip" onClick={onClose}>Skip tour</button>
        </div>
        <div aria-live="polite">
          <h2 id="tour-title">{step.title}</h2>
          <p id="tour-description">{step.description}</p>
        </div>
        <div className="tour-actions">
          <button type="button" disabled={index === 0} onClick={() => {
            if (index === 1) next.current.focus({ preventScroll: true });
            setIndex(index - 1);
          }}>Previous</button>
          <button ref={next} type="button" className="tour-next"
            onClick={last ? onClose : () => setIndex(index + 1)}>
            {last ? 'Done' : 'Next'}
          </button>
        </div>
      </div>
    </dialog>
  );
}
