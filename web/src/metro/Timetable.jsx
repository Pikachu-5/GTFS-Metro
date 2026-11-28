import { clockLabel, dateLabel, SECONDS_PER_DAY } from './schedule.js';

export default function Timetable({ timetable, disabled }) {
  const { clock, mode, start, end, seek, togglePlayback, goToNow, playbackRate } = timetable;
  const sliderTime = Math.max(start, Math.min(end, Math.round(clock.seconds / 60) * 60));
  const progress = (sliderTime - start) / (end - start) * 100;
  const playing = mode === 'playing';
  return (
    <section className="timeline" aria-label="Timetable replay">
      <div className="timeline-clock">
        <button
          className="replay-toggle" type="button" disabled={disabled}
          aria-label={playing ? 'Pause timetable replay' : 'Play timetable replay'}
          title={playing ? 'Pause replay' : 'Play replay'}
          onClick={togglePlayback}
        >
          <span className={playing ? 'pause-icon' : 'play-icon'} aria-hidden="true" />
        </button>
        <div className="clock-readout">
          <span className="clock-time">{clockLabel(clock.seconds)} <small>IST</small></span>
          <span className="clock-date">{dateLabel(clock)}</span>
        </div>
      </div>
      <div className="timeline-seek">
        <div className="timeline-label">
          <label htmlFor="timetable-time">Timetable replay</label>
          <span>{mode === 'now' ? 'Current time' : playing ? `Playing · ${playbackRate}×` : 'Paused'}</span>
        </div>
        <input
          id="timetable-time" type="range" min={start} max={end} step={60}
          value={sliderTime} disabled={disabled}
          aria-valuetext={`${clockLabel(sliderTime)} IST${sliderTime >= SECONDS_PER_DAY ? ', next day' : ''}`}
          style={{ '--progress': `${progress}%` }}
          onChange={(event) => seek(event.currentTarget.valueAsNumber)}
        />
        <div className="timeline-ticks" aria-hidden="true">
          <span>{clockLabel(start)}</span><span>12:00</span><span>18:00</span>
          <span>{clockLabel(end)}{end >= SECONDS_PER_DAY && ' +1'}</span>
        </div>
      </div>
      <button className="now-button" type="button" aria-pressed={mode === 'now'} onClick={goToNow} disabled={disabled}>
        <span aria-hidden="true" /> Now
      </button>
    </section>
  );
}
