import { clockLabel, dateLabel, SECONDS_PER_DAY } from './schedule.js';
import './timetable.css';

export default function Timetable({ timetable, showDate, showTrains, onShowTrains, disabled }) {
  const { clock, mode, start, end, seek, togglePlayback, goToNow, playbackRate } = timetable;
  const sliderTime = Math.max(start, Math.min(end, Math.round(clock.seconds / 60) * 60));
  const progress = (sliderTime - start) / Math.max(1, end - start) * 100;
  const ticks = [start, ...[43200, 64800].filter((tick) => tick > start && tick < end), end];
  const playing = mode === 'playing';
  return (
    <section className="timeline" aria-label="Timetable replay" data-tour="timetable">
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
          {showDate && <span className="clock-date">{dateLabel(clock)}</span>}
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
          {ticks.map((tick) => (
            <span key={tick}>{clockLabel(tick)}{tick >= SECONDS_PER_DAY && ' +1'}</span>
          ))}
        </div>
      </div>
      <div className="timeline-controls">
        <button className="now-button" type="button" aria-pressed={mode === 'now'} onClick={goToNow} disabled={disabled}>
          Now
        </button>
        <label className="train-toggle">
          <input type="checkbox" role="switch" checked={showTrains} disabled={disabled}
            onChange={(event) => onShowTrains(event.target.checked)} />
          Show trains
        </label>
      </div>
    </section>
  );
}
