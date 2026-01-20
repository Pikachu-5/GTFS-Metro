import { useEffect, useState } from 'react';
import { clockAtTimeOfDay, getLiveClock, secondsFromTime } from './schedule.js';

const playbackRate = 60;
const tickDelay = 250;
const secondsPerTick = playbackRate * tickDelay / 1000;

export function useTimetable(network) {
  const [now, setNow] = useState(() => new Date());
  const [replay, setReplay] = useState(null);
  const start = network ? Math.floor(secondsFromTime(network.firstDeparture) / 60) * 60 : 21600;
  const end = network ? Math.ceil(secondsFromTime(network.lastArrival) / 60) * 60 : 86400;
  const mode = replay ? (replay.playing ? 'playing' : 'paused') : 'now';
  const clock = replay ?? getLiveClock(now, network);

  useEffect(() => {
    if (mode === 'paused') return;
    if (mode === 'now') {
      const timer = setInterval(() => setNow(new Date()), 1000);
      return () => clearInterval(timer);
    }
    const timer = setInterval(() => {
      setReplay((current) => {
        if (!current?.playing) return current;
        const seconds = Math.min(end, current.seconds + secondsPerTick);
        return { ...current, seconds, playing: seconds < end };
      });
    }, tickDelay);
    return () => clearInterval(timer);
  }, [mode, end]);

  function replayDate() {
    return network ? [network.firstDate, clock.date, network.lastDate].sort()[1] : clock.date;
  }

  function seek(seconds) {
    setReplay({ date: replayDate(), seconds, playing: false });
  }

  function seekStationTime(seconds) {
    const stationClock = clockAtTimeOfDay({ ...clock, date: replayDate() }, seconds, network);
    setReplay({ ...stationClock, playing: false });
  }

  function togglePlayback() {
    if (mode === 'playing') {
      setReplay((current) => ({ ...current, playing: false }));
      return;
    }
    const seconds = clock.seconds >= start && clock.seconds < end
      ? clock.seconds : start;
    setReplay({ date: replayDate(), seconds, playing: true });
  }

  function goToNow() {
    setNow(new Date());
    setReplay(null);
  }

  return { clock, mode, start, end, seek, seekStationTime, togglePlayback, goToNow, playbackRate };
}
